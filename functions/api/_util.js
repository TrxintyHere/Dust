// c:\Users\corde\Documents\Dust\functions\api\_util.js
// Language: JavaScript (ES2022) / Cloudflare Pages Functions / Target: Dust Global Auth & Data API

export const OWNER_USERNAME = 'trxinty';

export const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(saltHex),
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function getBearerToken(request) {
  const auth = request.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookie = request.headers.get('Cookie') || '';
  const m = cookie.match(/(?:^|;\s*)dust_session=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export async function ensureSchema(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS users (
      username TEXT PRIMARY KEY,
      nickname TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      color1 TEXT NOT NULL DEFAULT '#f59e0b',
      color2 TEXT NOT NULL DEFAULT '#fb923c',
      avatar_url TEXT NOT NULL DEFAULT '',
      banner_url TEXT NOT NULL DEFAULT '',
      name_font TEXT NOT NULL DEFAULT 'Inter',
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS user_data (
      username TEXT PRIMARY KEY,
      saves_json TEXT NOT NULL DEFAULT '{}',
      favorites_json TEXT NOT NULL DEFAULT '[]',
      liked_tracks_json TEXT NOT NULL DEFAULT '[]',
      site_logins_json TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS chat_rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      topic TEXT NOT NULL DEFAULT '',
      owner TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      channel TEXT NOT NULL,
      username TEXT NOT NULL,
      text TEXT NOT NULL,
      media_url TEXT NOT NULL DEFAULT '',
      media_type TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS game_stats (
      game_id TEXT PRIMARY KEY,
      plays INTEGER NOT NULL DEFAULT 0,
      likes INTEGER NOT NULL DEFAULT 0,
      dislikes INTEGER NOT NULL DEFAULT 0
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS game_votes (
      game_id TEXT NOT NULL,
      voter_id TEXT NOT NULL,
      vote INTEGER NOT NULL,
      PRIMARY KEY (game_id, voter_id)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS presence (
      client_id TEXT PRIMARY KEY,
      username TEXT NOT NULL DEFAULT '',
      last_seen INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      username TEXT NOT NULL DEFAULT 'guest',
      status TEXT NOT NULL DEFAULT 'open',
      created_at INTEGER NOT NULL
    )`)
  ]);

  // Safe live migrations for existing dust-db tables
  const alters = [
    "ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN banner_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN name_font TEXT NOT NULL DEFAULT 'Inter'",
    "ALTER TABLE users ADD COLUMN banned INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE chat_messages ADD COLUMN media_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE chat_messages ADD COLUMN media_type TEXT NOT NULL DEFAULT ''"
  ];
  for (const sql of alters) {
    try { await db.prepare(sql).run(); } catch (_) {}
  }
}

export async function getSessionUser(env, request) {
  if (!env || !env.DB) return null;
  const token = getBearerToken(request);
  if (!token) return null;
  await ensureSchema(env.DB);
  const now = Date.now();
  const row = await env.DB.prepare(
    `SELECT u.username, u.nickname, u.bio, u.color1, u.color2, u.avatar_url, u.banner_url, u.name_font, u.banned, u.created_at
     FROM sessions s
     JOIN users u ON u.username = s.username
     WHERE s.token = ? AND s.expires_at > ?`
  ).bind(token, now).first();
  if (!row || Number(row.banned) === 1) return null;
  return { user: row, token };
}
