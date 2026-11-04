import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
const base =
  process.argv[2] || process.env.BOOM_TEST_URL || "https://boombatsa.win";
const api = spawnSync(process.execPath, ["scripts/test-site.mjs", base], {
  stdio: "inherit",
});
if (api.status !== 0) {
  console.error(
    "\nBrowser checks were not started because public-site prerequisites failed. Fix the reported access/configuration issue, then retry.",
  );
  process.exit(1);
}
const browser = spawnSync(
  process.execPath,
  [resolve("node_modules/@playwright/test/cli.js"), "test"],
  { env: { ...process.env, BOOM_TEST_URL: base }, stdio: "inherit" },
);
process.exitCode = browser.status ?? 1;
