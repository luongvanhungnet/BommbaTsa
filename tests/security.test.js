import { test } from "node:test";
import assert from "node:assert/strict";
import { canAdmin } from "../worker/policy.js";
test("admin access requires every independent security layer", () => {
  const valid = {
    accessVerified: true,
    subject: "staff-1",
    aal: "aal2",
    staff: { user_id: "staff-1", role: "admin", active: 1 },
  };
  assert.equal(canAdmin(valid), true);
  for (const override of [
    { accessVerified: false },
    { aal: "aal1" },
    { subject: "other" },
    { staff: null },
    { staff: { ...valid.staff, active: 0 } },
    { staff: { ...valid.staff, role: "customer" } },
  ])
    assert.equal(canAdmin({ ...valid, ...override }), false);
});
