export class ContentService {
  constructor(db) {
    this.db = db;
  }
  /** @returns {Promise<{success:true,data:object}|{success:false,error:{code:string,message:string}}>} */
  async execute({ action, userId, content, versionId }) {
    const fail = (code, message) => ({
      success: false,
      error: { code, message },
    });
    try {
      if (!userId)
        return fail("FORBIDDEN", "Administrator identity is required");
      if (action === "read") {
        const draft = await this.db
          .prepare(
            "SELECT title,description,updated_at FROM page_drafts WHERE user_id=?",
          )
          .bind(userId)
          .first();
        return { success: true, data: { draft } };
      }
      if (action === "restore") {
        content = await this.db
          .prepare("SELECT title,description FROM page_versions WHERE id=?")
          .bind(versionId)
          .first();
        if (!content) return fail("NOT_FOUND", "Version not found");
      }
      if (!["save", "publish", "restore"].includes(action))
        return fail("INVALID_INPUT", "Unknown content action");
      if (
        typeof content?.title !== "string" ||
        !content.title.trim() ||
        content.title.length > 120 ||
        typeof content?.description !== "string" ||
        !content.description.trim() ||
        content.description.length > 500
      )
        return fail(
          "INVALID_INPUT",
          "A headline (1–120 characters) and description (1–500 characters) are required",
        );
      const title = content.title.trim(),
        description = content.description.trim();
      if (action === "save") {
        await this.db.batch([
          this.db
            .prepare(
              "INSERT INTO page_drafts (user_id,title,description) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET title=excluded.title,description=excluded.description,updated_at=datetime('now')",
            )
            .bind(userId, title, description),
          this.db
            .prepare(
              "INSERT INTO audit_logs (id,user_id,action,target_id) VALUES (?,?,?,?)",
            )
            .bind(crypto.randomUUID(), userId, "content.draft", userId),
        ]);
        return { success: true, data: { saved: true } };
      }
      const id = crypto.randomUUID();
      await this.db.batch([
        this.db.prepare(
          "UPDATE page_versions SET published=0 WHERE published=1",
        ),
        this.db
          .prepare(
            "INSERT INTO page_versions (id,title,description,published,created_by) VALUES (?,?,?,1,?)",
          )
          .bind(id, title, description, userId),
        this.db.prepare("DELETE FROM page_drafts WHERE user_id=?").bind(userId),
        this.db
          .prepare(
            "INSERT INTO audit_logs (id,user_id,action,target_id) VALUES (?,?,?,?)",
          )
          .bind(
            crypto.randomUUID(),
            userId,
            action === "restore" ? "content.restore" : "content.publish",
            id,
          ),
      ]);
      return { success: true, data: { id, published: true } };
    } catch {
      return fail(
        "UNAVAILABLE",
        "Content could not be saved. Please try again.",
      );
    }
  }
}
