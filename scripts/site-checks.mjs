import assert from "node:assert/strict";

export async function checkSite(input) {
  const base = new URL(input);
  if (
    !["http:", "https:"].includes(base.protocol) ||
    base.username ||
    base.password
  )
    throw Error("Use an HTTP(S) site URL without credentials");
  const checks = [];
  let services = [],
    html = "";
  async function check(name, path, validate, headers = {}) {
    const started = performance.now();
    try {
      const response = await fetch(new URL(path, base), {
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      });
      const body = await response.text();
      if (
        response.status >= 300 &&
        response.status < 400 &&
        response.headers.get("location")
      ) {
        const target = new URL(response.headers.get("location"), base);
        throw Error(
          target.hostname.endsWith(".cloudflareaccess.com")
            ? "Cloudflare Access blocks this public route. Check the Access application protecting the public hostname."
            : `Unexpected redirect to ${target.origin}${target.pathname}`,
        );
      }
      await validate(response, body);
      checks.push({
        name,
        path,
        passed: true,
        status: response.status,
        durationMs: Math.round(performance.now() - started),
      });
    } catch (error) {
      checks.push({
        name,
        path,
        passed: false,
        durationMs: Math.round(performance.now() - started),
        error: error.message,
      });
    }
  }
  function security(response, privateApi = false) {
    assert.equal(
      response.headers.get("x-content-type-options"),
      "nosniff",
      "Missing nosniff header",
    );
    assert.equal(
      response.headers.get("x-frame-options"),
      "DENY",
      "Missing frame protection",
    );
    assert.match(
      response.headers.get("content-security-policy") || "",
      /frame-ancestors\s+'none'/,
      "Missing CSP frame protection",
    );
    if (privateApi)
      assert.match(
        response.headers.get("cache-control") || "",
        /no-store/,
        "Private API must not be cached",
      );
  }
  for (const path of [
    "/",
    "/services",
    "/account",
    "/login",
    "/signup",
    "/forgot-password",
    "/account/reset-password",
    "/auth/callback",
  ])
    await check(`Page ${path}`, path, (response, body) => {
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type") || "", /text\/html/);
      assert.match(body, /id=["']app["']/, "Missing application root");
      assert.match(body, /<script[^>]+src=/, "Missing application JavaScript");
      security(response);
      if (path === "/") html = body;
    });
  await check("Public configuration", "/api/config", (response, body) => {
    assert.equal(response.status, 200);
    const data = JSON.parse(body);
    assert.equal(data.appKind, "public");
    security(response, true);
  });
  await check("Service catalog and data", "/api/services", (response, body) => {
    assert.equal(response.status, 200);
    assert.match(
      response.headers.get("content-type") || "",
      /application\/json/,
    );
    const data = JSON.parse(body);
    assert.ok(
      Array.isArray(data.services) && data.services.length > 0,
      "Service catalog is empty or invalid",
    );
    const ids = new Set();
    for (const service of data.services) {
      assert.ok(
        typeof service.id === "string" && /^[a-z0-9-]+$/.test(service.id),
        "Invalid service ID",
      );
      assert.ok(!ids.has(service.id), "Duplicate service ID");
      ids.add(service.id);
      assert.ok(
        typeof service.name === "string" && service.name.trim(),
        "Missing service name",
      );
      assert.ok(
        typeof service.description === "string" && service.description.trim(),
        "Missing service description",
      );
      assert.equal(
        new URL(service.url).protocol,
        "https:",
        "Service destination must use HTTPS",
      );
    }
    services = data.services;
    security(response, true);
  });
  await check("Published homepage", "/api/content", (response, body) => {
    assert.equal(response.status, 200);
    const data = JSON.parse(body);
    assert.ok(data && typeof data === "object" && !Array.isArray(data));
    if (data.title !== undefined) {
      assert.ok(typeof data.title === "string" && data.title.trim());
      assert.equal(typeof data.description, "string");
    }
    security(response, true);
  });
  await check(
    "Customer API rejects guests",
    "/api/account/saved",
    (response) => {
      assert.equal(
        response.status,
        401,
        "Production authentication must reject guests with 401; 503 indicates broken configuration",
      );
      security(response, true);
    },
  );
  await check(
    "Customer API rejects forged tokens",
    "/api/account/saved",
    (response) => {
      assert.equal(response.status, 401, "Invalid tokens must be rejected");
      security(response, true);
    },
    { Authorization: "Bearer automated-test-invalid-token" },
  );
  await check(
    "Admin API inaccessible through public Worker",
    "/api/admin/analytics",
    (response) => {
      assert.equal(
        response.status,
        403,
        "Public Worker must deny admin API access",
      );
      security(response, true);
    },
  );
  if (services.length)
    await check(
      "Service detail page",
      `/services/${services[0].id}`,
      (response, body) => {
        assert.equal(response.status, 200);
        assert.match(body, /id=["']app["']/);
        security(response);
      },
    );
  const assets = [
    ...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g),
  ].map((match) => match[1]);
  if (!assets.some((path) => path.endsWith(".js")))
    checks.push({
      name: "Application assets",
      path: "/",
      passed: false,
      error: "No built JavaScript asset found",
    });
  for (const path of [...new Set(assets)])
    await check("Built asset", path, (response, body) => {
      assert.equal(response.status, 200);
      assert.ok(body.length > 0);
      assert.doesNotMatch(
        response.headers.get("content-type") || "",
        /text\/html/,
        "Asset incorrectly returned SPA HTML",
      );
      security(response);
    });
  return {
    checkedAt: new Date().toISOString(),
    baseUrl: base.origin,
    passed: checks.every((check) => check.passed),
    checks,
    limitations: [
      "Google account authentication and MFA require a separate real sign-in test.",
      "No customer data, content, or service records were modified.",
      "Response durations are observations, not a load or capacity test.",
    ],
  };
}
