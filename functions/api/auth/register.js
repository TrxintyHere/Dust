// c:\Users\corde\Documents\Dust\functions\api\auth\register.js
// Language: JavaScript (ES2022) / Cloudflare Pages Function / Route: POST /api/auth/register

import { json, randomHex, hashPassword, ensureSchema } from '../_util.js';

export async function onRequestPost({ request, env }) {
  if (!env || !env.DB) {
    return json({ error: 'Database binding (DB) not configured on Cloudflare Pages yet.' }, 503);
  }
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return json({ error: 'Invalid JSON request.' }, 400);
  }

  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return json({ error: 'Username must be 3-20 letters, numbers, or underscores.' }, 400);
  }
  if (password.length < 8 || password.length > 128) {
    return json({ error: 'Password must be at least 8 characters.' }, 400);
  }

  await ensureSchema(env.DB);

  const existing = await env.DB.prepare('SELECT username FROM users WHERE username = ?')
    .bind(username)
    .first();
  if (existing) {
    return json({ error: 'That username is already taken.' }, 409);
  }

  const salt = randomHex(16);
  const hash = await hashPassword(password, salt);
  const now = Date.now();
  const token = randomHex(32);
  const expiresAt = now + 1000 * 60 * 60 * 24 * 30; // 30 days

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO users (username, nickname, bio, color1, color2, password_hash, password_salt, created_at)
       VALUES (?, ?, '', '#f59e0b', '#fb923c', ?, ?, ?)`
    ).bind(username, username, hash, salt, now),
    env.DB.prepare(
      `INSERT INTO user_data (username, saves_json, favorites_json, liked_tracks_json, site_logins_json, updated_at)
       VALUES (?, '{}', '[]', '[]', '{}', ?)`
    ).bind(username, now),
    env.DB.prepare(
      `INSERT INTO sessions (token, username, expires_at) VALUES (?, ?, ?)`
    ).bind(token, username, expiresAt)
  ]);

  return json({
    token,
    user: {
      username,
      nickname: username,
      bio: '',
      color1: '#f59e0b',
      color2: '#fb923c',
      created_at: now
    }
  }, 201);
}
