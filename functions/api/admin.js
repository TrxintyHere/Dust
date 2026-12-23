// c:\Users\corde\Documents\Dust\functions\api\admin.js
// Language: JavaScript (ES2022) / Cloudflare Worker API / Route: /api/admin (Owner @trxinty only)

import { json, getSessionUser, OWNER_USERNAME } from './_util.js';

export async function onRequestGet({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth || auth.user.username !== OWNER_USERNAME) {
    return json({ error: 'Owner access only.' }, 403);
  }

  const usersRes = await env.DB.prepare(
    `SELECT username, nickname, color1, banned, created_at FROM users ORDER BY created_at DESC LIMIT 200`
  ).all();

  return json({ users: usersRes.results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth || auth.user.username !== OWNER_USERNAME) {
    return json({ error: 'Owner access only.' }, 403);
  }

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }

  const action = String(body.action || '');
  const target = String(body.username || '').trim().toLowerCase();

  if (action === 'ban' || action === 'unban') {
    if (!target || target === OWNER_USERNAME) {
      return json({ error: 'Cannot ban the owner account.' }, 400);
    }
    const bannedVal = action === 'ban' ? 1 : 0;
    const stmts = [
      env.DB.prepare('UPDATE users SET banned = ? WHERE username = ?').bind(bannedVal, target)
    ];
    if (bannedVal === 1) {
      stmts.push(env.DB.prepare('DELETE FROM sessions WHERE username = ?').bind(target));
    }
    await env.DB.batch(stmts);
    return json({ ok: true, username: target, banned: bannedVal });
  }

  if (action === 'clear_channel') {
    const channel = String(body.channel || 'lobby').slice(0, 48);
    await env.DB.prepare('DELETE FROM chat_messages WHERE channel = ?').bind(channel).run();
    return json({ ok: true, channel });
  }

  return json({ error: 'Unknown admin action.' }, 400);
}
