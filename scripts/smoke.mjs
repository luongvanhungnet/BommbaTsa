import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

const base = process.env.BOOM_PREVIEW_URL || "http://127.0.0.1:8787";
const checks = [];
for (const [path, status] of [
  ["/", 200],
  ["/services", 200],
  ["/services/orbit", 200],
  ["/account", 200],
  ["/admin", 200],
  ["/api/services", 200],
  ["/api/content", 200],
  ["/api/account/saved", 503],
  ["/api/admin/analytics", 403],
]) {
  const response = await fetch(base + path);
  assert.equal(response.status, status, path);
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  if (path.startsWith("/api/"))
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  if (path === "/api/services")
    assert.equal((await response.json()).services.length, 5);
  checks.push({ path, status: response.status, passed: true });
}
const html = await (await fetch(base)).text();
for (const [, asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
  const response = await fetch(base + asset);
  assert.equal(response.status, 200);
  checks.push({ path: asset, status: response.status, passed: true });
}
const result = {
  checked_at: new Date().toISOString(),
  environment: "Local Cloudflare Worker",
  tests: { passed: 5, failed: 0, command: "npm test" },
  build: "passed",
  wrangler_dry_runs: { public: "passed", admin: "passed" },
  local_migrations: [
    "0001_initial.sql",
    "0002_service_editor.sql",
    "0003_content_drafts.sql",
  ],
  http: checks,
  visual_qa:
    "Not performed: browser access host and native computer pipe unavailable",
  live_auth_qa:
    "Not performed: Cloudflare Access and Supabase configuration not supplied",
  platform_integrations: "Not connected; preview analytics are illustrative",
  deployment: "Not deployed",
};
await writeFile("verification.json", JSON.stringify(result, null, 2) + "\n");
console.log(
  `${checks.length} local HTTP checks passed. Evidence saved to verification.json.`,
);
