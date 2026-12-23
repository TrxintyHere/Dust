// c:\Users\corde\Documents\Dust\functions\api\auth\me.js
// Language: JavaScript (ES2022) / Cloudflare Pages Function / Route: /api/auth/me

import { json, getSessionUser, hashPassword, constantTimeEqual, randomHex } from '../_util.js';

export async function onRequestGet({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);
  return json({ user: auth.user });
}

export async function onRequestPatch({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }

  const ALLOWED_FONTS = ['Inter', 'JetBrains Mono', 'Space Grotesk', 'Syne', 'Playfair Display', 'Orbitron'];
  const nickname = String(body.nickname ?? auth.user.nickname).trim().slice(0, 24) || auth.user.username;
  const bio = String(body.bio ?? auth.user.bio).trim().slice(0, 300);
  const color1 = /^#[0-9a-fA-F]{6}$/.test(body.color1 || '') ? body.color1 : auth.user.color1;
  const color2 = /^#[0-9a-fA-F]{6}$/.test(body.color2 || '') ? body.color2 : auth.user.color2;
  const name_font = ALLOWED_FONTS.includes(body.name_font) ? body.name_font : (auth.user.name_font || 'Inter');

  const rawAv = body.avatar_url !== undefined ? String(body.avatar_url || '') : (auth.user.avatar_url || '');
  const rawBan = body.banner_url !== undefined ? String(body.banner_url || '') : (auth.user.banner_url || '');
  if (rawAv.length > 3500000 || rawBan.length > 4500000) {
    return json({ error: 'Avatar or banner file is too large (max ~3 MB).' }, 413);
  }

  await env.DB.prepare(
    'UPDATE users SET nickname = ?, bio = ?, color1 = ?, color2 = ?, avatar_url = ?, banner_url = ?, name_font = ? WHERE username = ?'
  ).bind(nickname, bio, color1, color2, rawAv, rawBan, name_font, auth.user.username).run();

  return json({
    user: { ...auth.user, nickname, bio, color1, color2, avatar_url: rawAv, banner_url: rawBan, name_font }
  });
}

// POST /api/auth/me -> Change password (verifies current password)
export async function onRequestPost({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }

  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');
  if (newPassword.length < 8 || newPassword.length > 128) {
    return json({ error: 'New password must be at least 8 characters.' }, 400);
  }

  const row = await env.DB.prepare('SELECT password_hash, password_salt FROM users WHERE username = ?')
    .bind(auth.user.username)
    .first();
  if (!row) return json({ error: 'Account not found.' }, 404);

  const curHash = await hashPassword(currentPassword, row.password_salt);
  if (!constantTimeEqual(curHash, row.password_hash)) {
    return json({ error: 'Current password is incorrect.' }, 401);
  }

  const newSalt = randomHex(16);
  const newHash = await hashPassword(newPassword, newSalt);
  await env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE username = ?')
    .bind(newHash, newSalt, auth.user.username)
    .run();

  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  if (!env || !env.DB) return json({ ok: true });
  const auth = await getSessionUser(env, request);
  if (auth) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(auth.token).run();
  }
  return json({ ok: true });
}
