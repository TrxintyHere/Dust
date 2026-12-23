// c:\Users\corde\Documents\Dust\functions\api\data.js
// Language: JavaScript (ES2022) / Cloudflare Pages Function / Route: /api/data

import { json, getSessionUser } from './_util.js';

export async function onRequestGet({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  const row = await env.DB.prepare(
    'SELECT saves_json, favorites_json, liked_tracks_json, site_logins_json, updated_at FROM user_data WHERE username = ?'
  ).bind(auth.user.username).first();

  if (!row) {
    return json({ saves: {}, favorites: [], likedTracks: [], siteLogins: {}, updatedAt: 0 });
  }
  return json({
    saves: JSON.parse(row.saves_json || '{}'),
    favorites: JSON.parse(row.favorites_json || '[]'),
    likedTracks: JSON.parse(row.liked_tracks_json || '[]'),
    siteLogins: JSON.parse(row.site_logins_json || '{}'),
    updatedAt: row.updated_at
  });
}

export async function onRequestPut({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }

  const now = Date.now();
  const savesJson = JSON.stringify(body.saves || {});
  const favsJson = JSON.stringify(Array.isArray(body.favorites) ? body.favorites : []);
  const likedJson = JSON.stringify(Array.isArray(body.likedTracks) ? body.likedTracks : []);
  const loginsJson = JSON.stringify(body.siteLogins || {});

  await env.DB.prepare(
    `INSERT INTO user_data (username, saves_json, favorites_json, liked_tracks_json, site_logins_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(username) DO UPDATE SET
       saves_json = excluded.saves_json,
       favorites_json = excluded.favorites_json,
       liked_tracks_json = excluded.liked_tracks_json,
       site_logins_json = excluded.site_logins_json,
       updated_at = excluded.updated_at`
  ).bind(auth.user.username, savesJson, favsJson, likedJson, loginsJson, now).run();

  return json({ ok: true, updatedAt: now });
}
