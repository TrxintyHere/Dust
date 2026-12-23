// c:\Users\corde\Documents\Dust\functions\api\auth\login.js
// Language: JavaScript (ES2022) / Cloudflare Pages Function / Route: POST /api/auth/login

import { json, randomHex, hashPassword, constantTimeEqual, ensureSchema } from '../_util.js';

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
  if (!username || !password) {
    return json({ error: 'Username and password are required.' }, 400);
  }

  await ensureSchema(env.DB);
  const row = await env.DB.prepare(
    `SELECT username, nickname, bio, color1, color2, avatar_url, banner_url, name_font, banned, password_hash, password_salt, created_at
     FROM users WHERE username = ?`
  ).bind(username).first();

  if (!row) {
    return json({ error: 'Incorrect username or password.' }, 401);
  }
  if (Number(row.banned) === 1) {
    return json({ error: 'This account has been banned by the owner.' }, 403);
  }

  const candidateHash = await hashPassword(password, row.password_salt);
  if (!constantTimeEqual(candidateHash, row.password_hash)) {
    return json({ error: 'Incorrect username or password.' }, 401);
  }

  const token = randomHex(32);
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 30;
  await env.DB.prepare('INSERT INTO sessions (token, username, expires_at) VALUES (?, ?, ?)')
    .bind(token, row.username, expiresAt)
    .run();

  return json({
    token,
    user: {
      username: row.username,
      nickname: row.nickname,
      bio: row.bio,
      color1: row.color1,
      color2: row.color2,
      avatar_url: row.avatar_url || '',
      banner_url: row.banner_url || '',
      name_font: row.name_font || 'Inter',
      created_at: row.created_at
    }
  });
}
