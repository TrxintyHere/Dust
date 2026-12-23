// c:\Users\corde\Documents\Dust\functions\api\chat.js
// Language: JavaScript (ES2022) / Cloudflare Pages Function / Route: /api/chat

import { json, getSessionUser, randomHex } from './_util.js';

export async function onRequestGet({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  const auth = await getSessionUser(env, request);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  const url = new URL(request.url);
  const channel = (url.searchParams.get('channel') || 'lobby').slice(0, 48);

  const roomsRes = await env.DB.prepare(
    'SELECT id, name, topic, owner, created_at FROM chat_rooms ORDER BY created_at DESC LIMIT 40'
  ).all();

  const msgsRes = await env.DB.prepare(
    `SELECT m.id, m.channel, m.username, m.text, m.created_at,
            u.nickname, u.color1, u.color2
     FROM chat_messages m
     LEFT JOIN users u ON u.username = m.username
     WHERE m.channel = ?
     ORDER BY m.created_at ASC
     LIMIT 120`
  ).bind(channel).all();

  return json({
    rooms: roomsRes.results || [],
    messages: (msgsRes.results || []).map((r) => ({
      id: r.id,
      channel: r.channel,
      handle: r.username,
      author: r.nickname || r.username,
      color1: r.color1 || '#f59e0b',
      color2: r.color2 || '#fb923c',
      text: r.text,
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

  const channel = String(body.channel || 'lobby').slice(0, 48);
  const text = String(body.text || '').trim().slice(0, 600);
  if (!text) return json({ error: 'Message cannot be empty.' }, 400);

  const id = 'msg_' + randomHex(8);
  const now = Date.now();
  await env.DB.prepare(
    'INSERT INTO chat_messages (id, channel, username, text, created_at) VALUES (?, ?, ?, ?, ?)'
  ).bind(id, channel, auth.user.username, text, now).run();

  return json({
    message: {
      id,
      channel,
      handle: auth.user.username,
      author: auth.user.nickname,
      color1: auth.user.color1,
      color2: auth.user.color2,
      text,
      createdAt: now
    }
  }, 201);
}
