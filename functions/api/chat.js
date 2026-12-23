// c:\Users\corde\Documents\Dust\functions\api\chat.js
// Language: JavaScript (ES2022) / Cloudflare Pages Function / Route: /api/chat

import { json, getSessionUser, randomHex, OWNER_USERNAME } from './_util.js';

export async function onRequestGet({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  const url = new URL(request.url);
  if (url.searchParams.get('action') === 'search_users') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 24);
    const res = await env.DB.prepare(
      `SELECT username, nickname, color1, color2, avatar_url FROM users
       WHERE banned = 0 AND username != ? AND (username LIKE ? OR nickname LIKE ?)
       ORDER BY username ASC LIMIT 12`
    ).bind(auth.user.username, `%${q}%`, `%${q}%`).all();
    return json({ users: res.results || [] });
  }

  const channel = (url.searchParams.get('channel') || 'lobby').slice(0, 64);

  // Enforce privacy on DM channels
  if (channel.startsWith('dm:')) {
    const parts = channel.split(':');
    const isParticipant = parts.length === 3 && (parts[1] === auth.user.username || parts[2] === auth.user.username);
    if (!isParticipant && auth.user.username !== OWNER_USERNAME) {
      return json({ error: 'Not a participant in this DM.' }, 403);
    }
  }

  const roomsRes = await env.DB.prepare(
    'SELECT id, name, topic, owner, created_at FROM chat_rooms ORDER BY created_at DESC LIMIT 40'
  ).all();

  const dmChansRes = await env.DB.prepare(
    `SELECT channel, MAX(created_at) AS last_at
     FROM chat_messages
     WHERE channel LIKE 'dm:%' AND (channel LIKE ? OR channel LIKE ?)
     GROUP BY channel
     ORDER BY last_at DESC
     LIMIT 30`
  ).bind(`dm:${auth.user.username}:%`, `dm:%:${auth.user.username}`).all();

  const msgsRes = await env.DB.prepare(
    `SELECT m.id, m.channel, m.username, m.text, m.media_url, m.media_type, m.created_at,
            u.nickname, u.color1, u.color2, u.avatar_url, u.name_font
     FROM chat_messages m
     LEFT JOIN users u ON u.username = m.username
     WHERE m.channel = ?
     ORDER BY m.created_at ASC
     LIMIT 120`
  ).bind(channel).all();

  return json({
    rooms: roomsRes.results || [],
    dmChannels: (dmChansRes.results || []).map((r) => r.channel),
    dmMeta: (dmChansRes.results || []).map((r) => ({ channel: r.channel, lastAt: Number(r.last_at || 0) })),
    messages: (msgsRes.results || []).map((r) => ({
      id: r.id,
      channel: r.channel,
      handle: r.username,
      author: r.nickname || r.username,
      color1: r.color1 || '#f59e0b',
      color2: r.color2 || '#fb923c',
      avatar_url: r.avatar_url || '',
      name_font: r.name_font || 'Inter',
      text: r.text,
      media_url: r.media_url || '',
      media_type: r.media_type || '',
      createdAt: r.created_at
    }))
  });
}

export async function onRequestPost({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }

  if (body.action === 'create_room') {
    const name = String(body.name || '').trim().slice(0, 24);
    const topic = String(body.topic || '').trim().slice(0, 80);
    if (name.length < 2) return json({ error: 'Room name too short.' }, 400);
    const id = 'room_' + randomHex(6);
    const now = Date.now();
    await env.DB.prepare(
      'INSERT INTO chat_rooms (id, name, topic, owner, created_at) VALUES (?, ?, ?, ?, ?)'
    ).bind(id, name, topic, auth.user.username, now).run();
    return json({ room: { id, name, topic, owner: auth.user.username, created_at: now } }, 201);
  }

  const channel = String(body.channel || 'lobby').slice(0, 64);
  if (channel.startsWith('dm:')) {
    const parts = channel.split(':');
    const isParticipant = parts.length === 3 && (parts[1] === auth.user.username || parts[2] === auth.user.username);
    if (!isParticipant && auth.user.username !== OWNER_USERNAME) {
      return json({ error: 'Not a participant in this DM.' }, 403);
    }
  }
  const text = String(body.text || '').trim().slice(0, 600);
  const media_url = String(body.media_url || '');
  const media_type = (body.media_type === 'image' || body.media_type === 'video') ? body.media_type : '';

  if (!text && !media_url) return json({ error: 'Message or media is required.' }, 400);
  if (media_url.length > 5500000) return json({ error: 'Media file too large (max ~4 MB).' }, 413);

  const id = 'msg_' + randomHex(8);
  const now = Date.now();
  await env.DB.prepare(
    'INSERT INTO chat_messages (id, channel, username, text, media_url, media_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, channel, auth.user.username, text, media_url, media_type, now).run();

  return json({
    message: {
      id,
      channel,
      handle: auth.user.username,
      author: auth.user.nickname,
      color1: auth.user.color1,
      color2: auth.user.color2,
      avatar_url: auth.user.avatar_url || '',
      name_font: auth.user.name_font || 'Inter',
      text,
      media_url,
      media_type,
      createdAt: now
    }
  }, 201);
}

export async function onRequestPatch({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }

  const id = String(body.id || '').trim();
  const text = String(body.text || '').trim().slice(0, 600);
  if (!id || !text) return json({ error: 'Message ID and text are required.' }, 400);

  const row = await env.DB.prepare('SELECT username FROM chat_messages WHERE id = ?').bind(id).first();
  if (!row) return json({ error: 'Message not found.' }, 404);
  if (row.username !== auth.user.username) return json({ error: 'You can only edit your own messages.' }, 403);

  await env.DB.prepare('UPDATE chat_messages SET text = ? WHERE id = ?').bind(text, id).run();
  return json({ ok: true, id, text });
}

export async function onRequestDelete({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  const url = new URL(request.url);
  const id = (url.searchParams.get('id') || '').trim();
  if (!id) return json({ error: 'Message ID is required.' }, 400);

  const row = await env.DB.prepare('SELECT username FROM chat_messages WHERE id = ?').bind(id).first();
  if (!row) return json({ error: 'Message not found.' }, 404);
  if (row.username !== auth.user.username && auth.user.username !== OWNER_USERNAME) {
    return json({ error: 'You can only delete your own messages.' }, 403);
  }

  await env.DB.prepare('DELETE FROM chat_messages WHERE id = ?').bind(id).run();
  return json({ ok: true, id });
}
