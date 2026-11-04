import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";
test("admin application assets require Access verification before rendering sign-in", async () => {
  let assetCalled = false;
  const response = await worker.fetch(
    new Request("https://admin.boombatsa.win/admin"),
    {
      APP_KIND: "admin",
      CF_ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com",
      CF_ACCESS_AUD: "expected",
      ASSETS: {
        fetch: async () => {
          assetCalled = true;
          return new Response("private admin shell");
        },
      },
    },
  );
  assert.equal(response.status, 403);
  assert.equal(assetCalled, false);
});
