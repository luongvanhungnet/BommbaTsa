PRAGMA foreign_keys = ON;
CREATE TABLE profiles (user_id TEXT PRIMARY KEY, saved TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE staff_members (user_id TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('admin','editor')), active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)));
CREATE TABLE page_versions (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)), created_by TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE UNIQUE INDEX only_one_published_page ON page_versions(published) WHERE published = 1;
CREATE TABLE audit_logs (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, action TEXT NOT NULL, target_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE service_events (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, service_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX events_by_date ON service_events(created_at);
CREATE INDEX events_by_user ON service_events(user_id,created_at);
