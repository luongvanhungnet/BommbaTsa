import { test, expect } from "@playwright/test";

test("signup confirmation exchanges its code and expired links show a recovery path", async ({
  page,
}) => {
  const now = Math.floor(Date.now() / 1000);
  const user = {
    id: "00000000-0000-4000-8000-000000000004",
    aud: "authenticated",
    role: "authenticated",
    email: "customer@example.com",
    email_confirmed_at: new Date().toISOString(),
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  const encoded = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encoded({ alg: "HS256", typ: "JWT" })}.${encoded({ sub: user.id, aud: "authenticated", exp: now + 3600, iat: now })}.fixture-signature`;
  await page.route("**/auth/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const body = url.pathname.endsWith("/token")
      ? {
          access_token: token,
          refresh_token: "fixture-refresh-token",
          expires_in: 3600,
          expires_at: now + 3600,
          token_type: "bearer",
          user,
        }
      : url.pathname.endsWith("/signup") || url.pathname.endsWith("/user")
        ? user
        : {};
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.route("**/api/account/saved", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: '{"saved":[]}',
    }),
  );
  await page.goto("/signup");
  await page.locator('#email-login input[name="email"]').fill(user.email);
  await page
    .locator('#email-login input[name="password"]')
    .fill("example-password-123");
  await page.locator('#email-login button[value="signup"]').click();
  await expect(page.locator('#email-login [role="status"]')).toContainText(
    "If confirmation is needed",
  );
  await page.goto("/auth/callback?code=fixture-signup-code");
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.locator("#signout")).toBeVisible();
  await expect(page.locator("#reset-password-form")).toHaveCount(0);
  await page.locator("#signout").click();
  await page.goto("/auth/callback?error=access_denied&error_code=otp_expired");
  await expect(
    page.getByRole("heading", { name: "This link could not be verified." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Back to sign in" }),
  ).toBeVisible();
});

test("signup, resend confirmation, and forgot-password show persistent results with the same-site callback", async ({
  page,
}) => {
  const calls = [];
  await page.route("**/auth/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const body = route.request().postDataJSON();
    calls.push({ path: url.pathname, url, body });
    const response = url.pathname.endsWith("/signup")
      ? {
          id: "00000000-0000-4000-8000-000000000001",
          aud: "authenticated",
          email: "customer@example.com",
          identities: [],
        }
      : {};
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(response),
    });
  });
  await page.goto("/account");
  await page
    .locator('#email-login input[name="email"]')
    .fill("customer@example.com");
  await page
    .locator('#email-login input[name="password"]')
    .fill("example-password-123");
  await page.locator('#email-login button[value="signup"]').click();
  await expect(page.locator('#email-login [role="status"]')).toContainText(
    "If confirmation is needed",
  );
  const origin = new URL(page.url()).origin;
  const signup = calls.find((call) => call.path.endsWith("/signup"));
  expect(signup.url.searchParams.get("redirect_to")).toBe(
    origin + "/auth/callback",
  );
  await page.getByRole("button", { name: "Resend confirmation" }).click();
  await expect(page.locator('#email-login [role="status"]')).toContainText(
    "If your account needs confirmation",
  );
  expect(calls.find((call) => call.path.endsWith("/resend")).body.type).toBe(
    "signup",
  );
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page
    .locator("#forgot-password-form input")
    .fill("customer@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(
    page.locator('#forgot-password-form [role="status"]'),
  ).toContainText("If an account exists");
  const recovery = calls.find((call) => call.path.endsWith("/recover"));
  expect(recovery.url.searchParams.get("redirect_to")).toBe(
    origin + "/auth/callback",
  );
});
test("email sign-in reports invalid credentials, syncs favorites, survives reload, and logs out", async ({
  page,
}) => {
  const now = Math.floor(Date.now() / 1000);
  const user = {
    id: "00000000-0000-4000-8000-000000000003",
    aud: "authenticated",
    role: "authenticated",
    email: "customer@example.com",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  const encoded = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encoded({ alg: "HS256", typ: "JWT" })}.${encoded({ sub: user.id, aud: "authenticated", exp: now + 3600, iat: now })}.fixture-signature`;
  let allowLogin = false,
    synced = [];
  await page.route("**/auth/v1/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/token") && !allowLogin) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          code: "invalid_credentials",
          msg: "Invalid login credentials",
        }),
      });
      return;
    }
    const body = url.pathname.endsWith("/token")
      ? {
          access_token: token,
          refresh_token: "fixture-refresh-token",
          expires_in: 3600,
          expires_at: now + 3600,
          token_type: "bearer",
          user,
        }
      : url.pathname.endsWith("/user")
        ? user
        : {};
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.route("**/api/account/saved", async (route) => {
    if (route.request().method() === "PUT")
      synced = route.request().postDataJSON().saved;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ saved: ["orbit"] }),
    });
  });
  await page.goto("/login");
  await page.locator('#email-login input[name="email"]').fill(user.email);
  await page
    .locator('#email-login input[name="password"]')
    .fill("example-password-123");
  await page.locator('#email-login button[value="signin"]').click();
  await expect(page.locator('#email-login [role="alert"]')).toContainText(
    "Email or password is incorrect",
  );
  allowLogin = true;
  await page.locator('#email-login button[value="signin"]').click();
  await expect(page.locator("#signout")).toBeVisible();
  expect(synced).toContain("orbit");
  await page.reload();
  await expect(page.locator("#signout")).toBeVisible();
  await page.locator("#signout").click();
  await expect(page.locator("#email-login")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("boom-saved"))).toBe(
    null,
  );
});
test("recovery callback opens password form, rejects mismatches, and signs out after updating", async ({
  page,
}) => {
  const now = Math.floor(Date.now() / 1000);
  const id = "00000000-0000-4000-8000-000000000002";
  const user = {
    id,
    aud: "authenticated",
    role: "authenticated",
    email: "customer@example.com",
    email_confirmed_at: new Date().toISOString(),
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  const encoded = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encoded({ alg: "HS256", typ: "JWT" })}.${encoded({ sub: id, aud: "authenticated", role: "authenticated", exp: now + 3600, iat: now })}.fixture-signature`;
  let updates = 0;
  await page.route("**/auth/v1/**", async (route) => {
    const url = new URL(route.request().url());
    let body = {};
    if (url.pathname.endsWith("/token"))
      body = {
        access_token: token,
        refresh_token: "fixture-refresh-token",
        expires_in: 3600,
        expires_at: now + 3600,
        token_type: "bearer",
        user,
      };
    else if (url.pathname.endsWith("/user")) {
      body = user;
      if (route.request().method() === "PUT") updates++;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto("/account/reset-password");
  await expect(
    page.getByRole("link", { name: "Request a new reset link" }),
  ).toBeVisible();
  await expect(page.locator("#reset-password-form")).toHaveCount(0);
  await page.goto("/forgot-password");
  await page.locator("#forgot-password-form input").fill(user.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(
    page.locator('#forgot-password-form [role="status"]'),
  ).toContainText("If an account exists");
  await page.goto("/auth/callback?code=fixture-recovery-code");
  await expect(page).toHaveURL(/\/account\/reset-password$/);
  await expect(page.locator("#reset-password-form")).toBeVisible();
  await page.locator('input[name="password"]').fill("new-example-password");
  await page
    .locator('input[name="confirmPassword"]')
    .fill("mismatched-password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(
    page.locator('#reset-password-form [role="alert"]'),
  ).toContainText("Passwords do not match");
  expect(updates).toBe(0);
  await page
    .locator('input[name="confirmPassword"]')
    .fill("new-example-password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('#email-login [role="status"]')).toContainText(
    "Password updated",
  );
  expect(updates).toBe(1);
});
