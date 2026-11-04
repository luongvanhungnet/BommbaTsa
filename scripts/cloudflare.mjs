import { loadEnv } from "vite";
import { publicConfig } from "../config/public.js";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { hasCompletedBackup } from './migration-backup.mjs';
import {oauthEnvironment} from '../config/cloudflare-auth.js';

const [command = "check", target = "public"] = process.argv.slice(2);
if (
  !["public", "admin"].includes(target) ||
  !["check", "dry-run", "deploy", "migrate"].includes(command)
) {
  console.error(
    "Usage: node scripts/cloudflare.mjs check|dry-run|deploy|migrate public|admin",
  );
  process.exit(1);
}
const env = loadEnv("production", process.cwd(), "");
const frontend = publicConfig(env, "production");
const required = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "CLOUDFLARE_D1_DATABASE_ID",
  ...(target === "admin" ? ["CF_ACCESS_TEAM_DOMAIN", "CF_ACCESS_AUD"] : []),
];
const missing = required.filter(
  (key) => !env[key] || /YOUR_|REPLACE_/.test(env[key]),
);
const useOAuth=env.CLOUDFLARE_AUTH_MODE==='oauth';
const childEnv = { ...(useOAuth?oauthEnvironment(process.env):process.env), WRANGLER_SEND_METRICS: "false" };
for (const key of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"])
  if (env[key] && !(useOAuth&&key==='CLOUDFLARE_API_TOKEN')) childEnv[key] = env[key];
const cli = resolve("node_modules/wrangler/bin/wrangler.js");
const invoke = (args, capture = false) =>
  spawnSync(process.execPath, [cli, ...args, ...(useOAuth?['--env-file',resolve('.env.example')]:[])], {
    env: childEnv,
    encoding: "utf8",
    stdio: capture ? "pipe" : "inherit",
  });
const auth = invoke(["whoami"], true);
const authenticated =
  auth.status === 0 &&
  !/not authenticated|not logged in/i.test(auth.stdout || "") &&
  /Account|API Token|OAuth/i.test(auth.stdout || "");
if (command === "check") {
  console.log(
    JSON.stringify(
      {
        target,
        supabaseConfigured: !!frontend.supabaseUrl && !!frontend.publishableKey,
        cloudflareAuthenticated: authenticated,
        missingConfiguration: missing,
        demoEnabled: false,
      },
      null,
      2,
    ),
  );
  process.exitCode = missing.length || !authenticated ? 1 : 0;
} else {
  if (missing.length) {
    console.error(`Missing production configuration: ${missing.join(", ")}`);
    process.exit(1);
  }
  if (command !== "dry-run" && !authenticated) {
    console.error(
      "Cloudflare authentication is required. Run npx wrangler login or configure a scoped API token.",
    );
    process.exit(1);
  }
  const source = await readFile(`wrangler.${target}.jsonc`, "utf8");
  const config = JSON.parse(source.replace(/,\s*([}\]])/g, "$1"));
  config.main = resolve(config.main);
  config.assets.directory = resolve(config.assets.directory);
  if (env.CLOUDFLARE_ACCOUNT_ID) config.account_id = env.CLOUDFLARE_ACCOUNT_ID;
  config.vars.SUPABASE_URL = frontend.supabaseUrl;
  if (target === "public") {
    const adminDomain = env.ADMIN_DOMAIN || "admin.boombatsa.win";
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(adminDomain))
      throw Error("Invalid admin domain");
    config.vars.ADMIN_ORIGIN = `https://${adminDomain}`;
  }
  config.d1_databases[0].database_id = env.CLOUDFLARE_D1_DATABASE_ID;
  config.d1_databases[0].migrations_dir = resolve("migrations");
  if (target === "admin") {
    config.vars.CF_ACCESS_TEAM_DOMAIN = env.CF_ACCESS_TEAM_DOMAIN;
    config.vars.CF_ACCESS_AUD = env.CF_ACCESS_AUD;
  }
  const domain =
    env[target === "admin" ? "ADMIN_DOMAIN" : "PUBLIC_DOMAIN"] ||
    (target === "admin" ? "admin.boombatsa.win" : "boombatsa.win");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain))
    throw Error("Invalid custom domain");
  config.routes = [{ pattern: domain, custom_domain: true }];
  config.workers_dev = false;
  config.preview_urls = false;
  await mkdir(".deployment", { recursive: true });
  const path = resolve(`.deployment/wrangler.${target}.json`);
  await writeFile(path, JSON.stringify(config, null, 2) + "\n");
  const args =
    command === "migrate"
      ? ["d1", "migrations", "apply", "DB", "--remote", "--config", path]
      : [
          "deploy",
          "--config",
          path,
          ...(command === "dry-run"
            ? ["--dry-run", "--outdir", resolve(`.deployment/dry-${target}`)]
            : []),
        ];
  if (command === "deploy") {
    const check = spawnSync(
      process.execPath,
      ["scripts/check-secrets.mjs", "--dist"],
      { stdio: "inherit" },
    );
    if (check.status !== 0) process.exit(check.status || 1);
  }
  if (command === "migrate") {
    const backup = resolve(`.deployment/d1-backup-${crypto.randomUUID()}.sql`);
    const exported = invoke([
      "d1",
      "export",
      "DB",
      "--remote",
      "--config",
      path,
      "--output",
      backup,
    ]);
    if (!hasCompletedBackup(exported.status, backup)) {
      console.error("Backup was canceled, failed, or produced no file; migrations were not applied.");
      process.exit(1);
    }
  }
  const completed = invoke(args);
  process.exitCode = completed.status ?? 1;
}
