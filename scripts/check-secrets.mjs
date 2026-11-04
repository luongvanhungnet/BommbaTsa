import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { loadEnv } from "vite";

const env = loadEnv("production", process.cwd(), "");
const secrets = Object.entries(env)
  .filter(
    ([name, value]) =>
      /SECRET|TOKEN|PASSWORD|PRIVATE_KEY|ACCESS_KEY/.test(name) &&
      !name.includes("PUBLISHABLE") &&
      value.length >= 12,
  )
  .map(([name, value]) => ({ name, value }));
const files = process.argv.includes("--dist")
  ? walk("dist")
  : execFileSync(
      "git",
      ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
      { encoding: "utf8" },
    )
      .split("\0")
      .filter(Boolean);
const findings = [];
for (const file of files) {
  if (
    /(?:^|\/)\.env(?!.*\.example$)|(?:^|\/)(?:\.dev\.vars|credentials|\.secrets|\.deployment)(?:[/.]|$)|\.(?:pem|p12|pfx|key)$/.test(
      file,
    )
  )
    findings.push({
      file,
      reason: "Private configuration must not be tracked",
    });
  let content;
  try {
    content = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  for (const secret of secrets)
    if (content.includes(secret.value))
      findings.push({
        file,
        reason: `Contains private value from ${secret.name}`,
      });
  if (
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|sb_secret_[A-Za-z0-9_-]{24,})/.test(
      content,
    )
  )
    findings.push({ file, reason: "Credential-like content" });
}
if (findings.length) {
  for (const finding of findings)
    console.error(`${finding.file}: ${finding.reason}`);
  process.exitCode = 1;
} else
  console.log(
    `Secret check passed for ${files.length} ${process.argv.includes("--dist") ? "build artifacts" : "Git candidate files"}. No private values printed.`,
  );
function walk(path) {
  return readdirSync(path).flatMap((name) => {
    const target = `${path}/${name}`;
    return statSync(target).isDirectory() ? walk(target) : [target];
  });
}
