import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { SignJWT, generateKeyPair, exportJWK } from "jose";
import worker from "../worker/index.js";

test("API verifies signatures and scopes saved services to the verified identity", async () => {
  const { publicKey, privateKey } = await generateKeyPair("ES256");
  const jwk = {
    ...(await exportJWK(publicKey)),
    kid: "test",
    alg: "ES256",
    use: "sig",
  };
  const server = createServer((_req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const signed = async (key = privateKey, expiration = "5m") =>
      new SignJWT({ aal: "aal2", email: "admin@example.com", role: "admin" })
        .setProtectedHeader({ alg: "ES256", kid: "test" })
        .setSubject("verified-customer")
        .setIssuer(`${base}/auth/v1`)
        .setAudience("authenticated")
        .setExpirationTime(expiration)
        .sign(key);
    let selectedUser;
    const env = {
      APP_KIND: "public",
      SUPABASE_URL: base,
      DB: {
        prepare: () => ({
          bind: (id) => {
            selectedUser = id;
            return { first: async () => ({ saved: '["orbit"]' }) };
          },
        }),
      },
    };
    const req = (path, token) =>
      new Request(`https://boombatsa.win${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    const valid = await worker.fetch(
      req("/api/account/saved", await signed()),
      env,
    );
    assert.equal(valid.status, 200);
    assert.deepEqual(await valid.json(), { saved: ["orbit"] });
    assert.equal(selectedUser, "verified-customer");
    assert.equal(valid.headers.get("Cache-Control"), "no-store");
    const { privateKey: attacker } = await generateKeyPair("ES256");
    assert.equal(
      (
        await worker.fetch(
          req("/api/account/saved", await signed(attacker)),
          env,
        )
      ).status,
      401,
    );
    assert.equal(
      (
        await worker.fetch(
          req("/api/account/saved", await signed(privateKey, "-1s")),
          env,
        )
      ).status,
      401,
    );
    assert.equal(
      (await worker.fetch(req("/api/account/saved"), env)).status,
      401,
    );
    assert.equal(
      (await worker.fetch(req("/api/admin/analytics", await signed()), env))
        .status,
      403,
    );
    assert.equal(
      (
        await worker.fetch(req("/api/admin/analytics", await signed()), {
          ...env,
          APP_KIND: "admin",
          CF_ACCESS_TEAM_DOMAIN: "example.cloudflareaccess.com",
          CF_ACCESS_AUD: "required",
        })
      ).status,
      403,
    );
    const crossOrigin = new Request("https://boombatsa.win/api/account/saved", {
      method: "PUT",
      headers: {
        Origin: "https://attacker.example",
        "Content-Type": "application/json",
      },
      body: '{"saved":[]}',
    });
    assert.equal((await worker.fetch(crossOrigin, env)).status, 403);
    const unconfigured = await worker.fetch(req("/api/account/saved"), {
      APP_KIND: "public",
    });
    assert.equal(unconfigured.status, 503);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
