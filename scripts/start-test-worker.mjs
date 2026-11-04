import { loadEnv } from "vite";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { oauthEnvironment } from "../config/cloudflare-auth.js";
const env = loadEnv("production", process.cwd(), "");
const config = JSON.parse(
  (await readFile("wrangler.public.jsonc", "utf8")).replace(
    /,\s*([}\]])/g,
    "$1",
  ),
);
config.main = resolve(config.main);
config.assets.directory = resolve(config.assets.directory);
config.vars.SUPABASE_URL =
  env.SUPABASE_URL || "https://test-project.supabase.co";
config.d1_databases[0].migrations_dir = resolve("migrations");
await mkdir(".deployment", { recursive: true });
const path = resolve(".deployment/wrangler.test.json");
await writeFile(path, JSON.stringify(config));
const cli = resolve("node_modules/wrangler/bin/wrangler.js");
const state = resolve(".deployment/test-state");
const childEnv = {
  ...oauthEnvironment(process.env),
  WRANGLER_SEND_METRICS: "false",
  WRANGLER_LOG: "error",
};
const migrations = spawnSync(
  process.execPath,
  [
    cli,
    "d1",
    "migrations",
    "apply",
    "DB",
    "--local",
    "--config",
    path,
    "--persist-to",
    state,
    "--env-file",
    resolve(".env.example"),
  ],
  { env: childEnv, stdio: "inherit" },
);
if (migrations.status !== 0) process.exit(migrations.status ?? 1);
const child = spawn(
  process.execPath,
  [
    cli,
    "dev",
    "--config",
    path,
    "--port",
    "4178",
    "--ip",
    "127.0.0.1",
    "--persist-to",
    state,
    "--env-file",
    resolve(".env.example"),
  ],
  { env: childEnv, stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    child.kill(signal);
  });
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
