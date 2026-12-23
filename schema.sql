-- c:\Users\corde\Documents\Dust\schema.sql
-- Cloudflare D1 Schema for Dust Global Accounts, Cloud Saves & Lounge Chat

CREATE TABLE IF NOT EXISTS users (
  username TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  color1 TEXT NOT NULL DEFAULT '#f59e0b',
  color2 TEXT NOT NULL DEFAULT '#fb923c',
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_data (
  username TEXT PRIMARY KEY,
  saves_json TEXT NOT NULL DEFAULT '{}',
  favorites_json TEXT NOT NULL DEFAULT '[]',
  liked_tracks_json TEXT NOT NULL DEFAULT '[]',
  site_logins_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chat_rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  owner TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,
  username TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_channel ON chat_messages(channel, created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(username);
