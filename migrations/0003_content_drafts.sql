CREATE TABLE page_drafts (
 user_id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
