CREATE TABLE service_overrides (id TEXT PRIMARY KEY, definition TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')));
