// c:\Users\corde\Documents\Dust\functions\api\presence.js
// Language: JavaScript (ES2022) / Cloudflare Worker API / Route: /api/presence

import { json, ensureSchema, getSessionUser } from './_util.js';

const ACTIVE_WINDOW_MS = 1000 * 60 * 2; // 2 minutes

export async function onRequestPost({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  await ensureSchema(env.DB);

  let body = {};
  try { body = await request.json(); } catch (_) {}

  const auth = await getSessionUser(env, request);
  const rawCid = String(body.clientId || '').trim().slice(0, 64);
  const clientId = auth ? 'u:' + auth.user.username : (rawCid ? 'c:' + rawCid : '');
  const now = Date.now();

  const stmts = [];
  if (clientId) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO presence (client_id, username, last_seen) VALUES (?, ?, ?)
         ON CONFLICT(client_id) DO UPDATE SET username = excluded.username, last_seen = excluded.last_seen`
      ).bind(clientId, auth ? auth.user.username : '', now)
    );
  }
  stmts.push(env.DB.prepare('DELETE FROM presence WHERE last_seen < ?').bind(now - ACTIVE_WINDOW_MS * 3));
  await env.DB.batch(stmts);

  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM presence WHERE last_seen >= ?')
    .bind(now - ACTIVE_WINDOW_MS)
    .first();

  return json({ online: Math.max(1, Number(countRow?.cnt || 1)) });
}

export async function onRequestGet({ env }) {
  if (!env || !env.DB) return json({ online: 1 });
  await ensureSchema(env.DB);
  const now = Date.now();
  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM presence WHERE last_seen >= ?')
    .bind(now - ACTIVE_WINDOW_MS)
    .first();
  return json({ online: Number(countRow?.cnt || 0) });
}
