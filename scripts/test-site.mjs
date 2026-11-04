import { mkdir, writeFile } from "node:fs/promises";
import { checkSite } from "./site-checks.mjs";
const base =
  process.argv[2] || process.env.BOOM_TEST_URL || "https://boombatsa.win";
try {
  const result = await checkSite(base);
  await mkdir("test-reports", { recursive: true });
  await writeFile(
    "test-reports/site-checks.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  for (const check of result.checks)
    console.log(
      `${check.passed ? "PASS" : "FAIL"} ${check.name} (${check.durationMs ?? 0} ms)${check.error ? " — " + check.error : ""}`,
    );
  console.log(
    `\n${result.checks.filter((check) => check.passed).length}/${result.checks.length} checks passed. Report: test-reports/site-checks.json`,
  );
  process.exitCode = result.passed ? 0 : 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
