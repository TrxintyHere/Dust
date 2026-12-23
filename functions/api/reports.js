// c:\Users\corde\Documents\Dust\functions\api\reports.js
// Language: JavaScript (ES2022) / Cloudflare Worker API / Route: /api/reports

import { json, ensureSchema, getSessionUser, randomHex, OWNER_USERNAME } from './_util.js';

export async function onRequestPost({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  await ensureSchema(env.DB);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }

  const kind = body.kind === 'bug' ? 'bug' : 'request';
  const title = String(body.title || '').trim().slice(0, 80);
  const details = String(body.details || '').trim().slice(0, 500);
  if (title.length < 2) return json({ error: 'Please enter a short title.' }, 400);

  const auth = await getSessionUser(env, request);
  const username = auth ? auth.user.username : 'guest';
  const id = 'rep_' + randomHex(6);
  const now = Date.now();

  await env.DB.prepare(
    'INSERT INTO reports (id, kind, title, details, username, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, kind, title, details, username, 'open', now).run();

  return json({ ok: true, id }, 201);
}

export async function onRequestGet({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth || auth.user.username !== OWNER_USERNAME) {
    return json({ error: 'Owner access only.' }, 403);
  }
  await ensureSchema(env.DB);
  const res = await env.DB.prepare(
    'SELECT id, kind, title, details, username, status, created_at FROM reports ORDER BY created_at DESC LIMIT 100'
  ).all();
  return json({ reports: res.results || [] });
}

export async function onRequestDelete({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth || auth.user.username !== OWNER_USERNAME) {
    return json({ error: 'Owner access only.' }, 403);
  }
  const url = new URL(request.url);
  const id = (url.searchParams.get('id') || '').trim();
  if (!id) return json({ error: 'Report ID required.' }, 400);
  await env.DB.prepare('DELETE FROM reports WHERE id = ?').bind(id).run();
  return json({ ok: true, id });
}
