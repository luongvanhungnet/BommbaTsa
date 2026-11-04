import { test } from "node:test";
import assert from "node:assert/strict";
import { AuthFlow } from "../src/auth-flow.js";
test("email confirmation and recovery always return to the configured site origin", async () => {
  const calls = [];
  const client = {
    auth: {
      signUp: async (input) => {
        calls.push(["signup", input]);
        return { data: { session: null }, error: null };
      },
      resetPasswordForEmail: async (...args) => {
        calls.push(["recover", ...args]);
        return { data: {}, error: null };
      },
      resend: async (input) => {
        calls.push(["resend", input]);
        return { data: {}, error: null };
      },
    },
  };
  const flow = new AuthFlow(client, "https://boombatsa.win");
  assert.equal(
    (
      await flow.execute({
        action: "signup",
        email: "customer@example.com",
        password: "secure-password",
      })
    ).success,
    true,
  );
  assert.equal(
    calls[0][1].options.emailRedirectTo,
    "https://boombatsa.win/auth/callback",
  );
  assert.equal(
    (await flow.execute({ action: "forgot", email: "customer@example.com" }))
      .success,
    true,
  );
  assert.equal(calls[1][2].redirectTo, "https://boombatsa.win/auth/callback");
  assert.equal(
    (await flow.execute({ action: "resend", email: "customer@example.com" }))
      .success,
    true,
  );
  assert.equal(calls[2][1].type, "signup");
  assert.equal(
    calls[2][1].options.emailRedirectTo,
    "https://boombatsa.win/auth/callback",
  );
});
test("password reset requires verified recovery, matching passwords, and a valid authenticated session", async () => {
  let changes = 0;
  const client = {
    auth: {
      getUser: async () => ({
        data: { user: { id: "recovery-user" } },
        error: null,
      }),
      updateUser: async () => {
        changes++;
        return { data: { user: { id: "recovery-user" } }, error: null };
      },
    },
  };
  const flow = new AuthFlow(client, "https://boombatsa.win");
  const valid = {
    action: "update-password",
    password: "new-secure-password",
    confirmPassword: "new-secure-password",
    recoveryVerified: true,
  };
  assert.equal(
    (await flow.execute({ ...valid, recoveryVerified: false })).success,
    false,
  );
  assert.equal(
    (await flow.execute({ ...valid, confirmPassword: "different-password" }))
      .success,
    false,
  );
  assert.equal(changes, 0);
  assert.equal((await flow.execute(valid)).success, true);
  assert.equal(changes, 1);
  client.auth.getUser = async () => ({
    data: { user: null },
    error: { status: 401 },
  });
  assert.equal((await flow.execute(valid)).success, false);
  assert.equal(changes, 1);
});
