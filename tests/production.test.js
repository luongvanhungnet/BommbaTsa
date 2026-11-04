import { test } from "node:test";
import assert from "node:assert/strict";
import { publicConfig } from "../config/public.js";

test("production frontend receives only explicitly allowlisted public configuration", () => {
  const input = {
    SUPABASE_URL: "https://project.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
    SUPABASE_SECRET_KEY: "private-server-value",
    SUPABASE_STORAGE_SECRET_KEY: "private-storage-value",
    VITE_UNSAFE_SECRET: "private-prefixed-value",
  };
  assert.deepEqual(publicConfig(input, "production"), {
    supabaseUrl: input.SUPABASE_URL,
    publishableKey: input.SUPABASE_PUBLISHABLE_KEY,
    demoEnabled: false,
  });
  assert.equal(publicConfig(input, "development").demoEnabled, true);
  assert.equal(
    JSON.stringify(publicConfig(input, "production")).includes("private-"),
    false,
  );
  assert.throws(
    () =>
      publicConfig(
        { ...input, SUPABASE_PUBLISHABLE_KEY: "sb_secret_not-a-public-key" },
        "production",
      ),
    /publishable/i,
  );
});
