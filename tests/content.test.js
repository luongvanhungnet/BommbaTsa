import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { ContentService } from "../worker/content.js";

test("admin drafts persist independently and restoring a version creates audited history", async () => {
  const sqlite = new DatabaseSync(":memory:");
  for (const path of [
    "0001_initial.sql",
    "0002_service_editor.sql",
    "0003_content_drafts.sql",
  ])
    sqlite.exec(
      readFileSync(new URL("../migrations/" + path, import.meta.url), "utf8"),
    );
  const db = {
    prepare(sql) {
      let params = [];
      const statement = {
        bind(...values) {
          params = values;
          return statement;
        },
        async first() {
          return sqlite.prepare(sql).get(...params) || null;
        },
        async run() {
          return sqlite.prepare(sql).run(...params);
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...params) };
        },
      };
      return statement;
    },
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const result = [];
        for (const statement of statements) result.push(await statement.run());
        sqlite.exec("COMMIT");
        return result;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
  try {
    const service = new ContentService(db);
    const draft = await service.execute({
      action: "save",
      userId: "admin-one",
      content: { title: "First title", description: "First description" },
    });
    assert.equal(draft.success, true);
    assert.equal(
      (await service.execute({ action: "read", userId: "admin-two" })).data
        .draft,
      null,
    );
    assert.equal(
      (await service.execute({ action: "read", userId: "admin-one" })).data
        .draft.title,
      "First title",
    );
    const first = await service.execute({
      action: "publish",
      userId: "admin-one",
      content: { title: "First title", description: "First description" },
    });
    assert.equal(first.success, true);
    assert.equal(
      (await service.execute({ action: "read", userId: "admin-one" })).data
        .draft,
      null,
    );
    await service.execute({
      action: "publish",
      userId: "admin-one",
      content: { title: "Second title", description: "Second description" },
    });
    const restored = await service.execute({
      action: "restore",
      userId: "admin-one",
      versionId: first.data.id,
    });
    assert.equal(restored.success, true);
    assert.notEqual(restored.data.id, first.data.id);
    assert.equal(
      sqlite.prepare("SELECT title FROM page_versions WHERE published=1").get()
        .title,
      "First title",
    );
    assert.equal(
      sqlite.prepare("SELECT COUNT(*) AS n FROM page_versions").get().n,
      3,
    );
    assert.equal(
      sqlite
        .prepare(
          "SELECT COUNT(*) AS n FROM audit_logs WHERE action='content.restore'",
        )
        .get().n,
      1,
    );
    assert.equal(
      (
        await service.execute({
          action: "save",
          userId: "admin-one",
          content: { title: "", description: "invalid" },
        })
      ).success,
      false,
    );
    assert.equal(
      (
        await service.execute({
          action: "restore",
          userId: "admin-one",
          versionId: "nonexistent",
        })
      ).success,
      false,
    );
  } finally {
    sqlite.close();
  }
});
