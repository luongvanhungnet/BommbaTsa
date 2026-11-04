import { test, expect } from "@playwright/test";

test("homepage renders, navigation works, and layout fits the viewport", async ({
  page,
}, testInfo) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator(".hero-copy h1")).toBeVisible();
  await expect(page.locator(".hero-art")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    )
    .toBe(true);
  await page.locator('.hero-buttons [data-scroll="explore"]').click();
  await expect(page.locator("#explore h2")).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("homepage.png"),
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test("catalog filters, searches, and recovers from no results", async ({
  page,
}) => {
  await page.goto("/services");
  await expect(page.locator(".service-card").first()).toBeVisible();
  await page.locator('[data-filter="YouTube"]').click();
  await expect(page.locator(".service-card")).toHaveCount(1);
  await expect(page.locator(".service-card .platform")).toContainText(
    "YouTube",
  );
  await page
    .getByRole("searchbox", { name: "Search services" })
    .fill("no-service-matches-this-test");
  await expect(page.locator(".empty-state")).toContainText("No services found");
  await page.getByRole("searchbox", { name: "Search services" }).fill("");
  await page.locator('[data-filter="All services"]').click();
  await expect(page.locator(".service-card").first()).toBeVisible();
});

test("guest favorite survives reload and can be removed", async ({ page }) => {
  await page.goto("/services");
  const save = page.locator("[data-save]").first();
  await expect(save).toBeVisible();
  const id = await save.getAttribute("data-save");
  await save.click();
  await page.goto("/account");
  await expect(page.locator(`.service-card [data-save="${id}"]`)).toBeVisible();
  await page.reload();
  await expect(page.locator(`.service-card [data-save="${id}"]`)).toBeVisible();
  await page.locator(`.service-card [data-save="${id}"]`).click();
  await expect(page.locator(".empty-state")).toBeVisible();
});

test("service detail opens and returns to catalog", async ({ page }) => {
  await page.goto("/services");
  await page.locator(".service-card .card-image").first().click();
  await expect(page).toHaveURL(/\/services\/[^/]+$/);
  await expect(page.locator(".detail h1")).toBeVisible();
  await page.getByRole("link", { name: "Back to our universe" }).click();
  await expect(page).toHaveURL(/\/services$/);
});

test("Google login requests the current origin callback without logging into Google", async ({
  page,
}) => {
  await page.goto("/account");
  const button = page.locator("#google-login");
  await expect(button).toBeVisible();
  let authorize;
  await page.route("**/auth/v1/authorize?**", async (route) => {
    authorize = new URL(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: "text/plain",
      body: "OAuth redirect captured for automated test. No Google login performed.",
    });
  });
  const origin = new URL(page.url()).origin;
  await button.click();
  await expect
    .poll(() => authorize?.searchParams.get("provider"))
    .toBe("google");
  expect(authorize.searchParams.get("redirect_to")).toBe(
    origin + "/auth/callback",
  );
  expect(authorize.searchParams.get("code_challenge")).toBeTruthy();
});

test("production admin preview is unavailable", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.locator("#demo-admin")).toHaveCount(0);
  await expect(page.locator(".admin-shell")).toHaveCount(0);
});
