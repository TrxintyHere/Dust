// c:\Users\corde\Documents\Dust\functions\api\games.js
// Language: JavaScript (ES2022) / Cloudflare Worker API / Route: /api/games

import { json, ensureSchema, getSessionUser } from './_util.js';

export async function onRequestGet({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  await ensureSchema(env.DB);

  const url = new URL(request.url);
  const auth = await getSessionUser(env, request);
  const voterId = auth ? 'u:' + auth.user.username : 'c:' + (url.searchParams.get('clientId') || 'anon').slice(0, 64);

  const [statsRes, votesRes] = await Promise.all([
    env.DB.prepare('SELECT game_id, plays, likes, dislikes FROM game_stats').all(),
    env.DB.prepare('SELECT game_id, vote FROM game_votes WHERE voter_id = ?').bind(voterId).all()
  ]);

  const stats = {};
  for (const row of statsRes.results || []) {
    stats[row.game_id] = {
      plays: Number(row.plays || 0),
      likes: Number(row.likes || 0),
      dislikes: Number(row.dislikes || 0)
    };
  }

  const myVotes = {};
  for (const row of votesRes.results || []) {
    myVotes[row.game_id] = Number(row.vote || 0);
  }

  return json({ stats, myVotes });
}

export async function onRequestPost({ request, env }) {
  if (!env || !env.DB) return json({ error: 'DB unavailable' }, 503);
  await ensureSchema(env.DB);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }

  const gameId = String(body.gameId || '').trim().slice(0, 80);
  const action = String(body.action || '');
  if (!gameId) return json({ error: 'gameId required' }, 400);

  if (action === 'play') {
    await env.DB.prepare(
      `INSERT INTO game_stats (game_id, plays, likes, dislikes) VALUES (?, 1, 0, 0)
       ON CONFLICT(game_id) DO UPDATE SET plays = plays + 1`
    ).bind(gameId).run();

    const row = await env.DB.prepare('SELECT plays, likes, dislikes FROM game_stats WHERE game_id = ?').bind(gameId).first();
    return json({ gameId, stats: row || { plays: 1, likes: 0, dislikes: 0 } });
  }

  if (action === 'vote') {
    const auth = await getSessionUser(env, request);
    const clientId = String(body.clientId || 'anon').slice(0, 64);
    const voterId = auth ? 'u:' + auth.user.username : 'c:' + clientId;
    const nextVote = body.vote === 1 ? 1 : body.vote === -1 ? -1 : 0;

    const existing = await env.DB.prepare(
      'SELECT vote FROM game_votes WHERE game_id = ? AND voter_id = ?'
    ).bind(gameId, voterId).first();
    const prevVote = existing ? Number(existing.vote) : 0;

    if (prevVote !== nextVote) {
      const likeDelta = (nextVote === 1 ? 1 : 0) - (prevVote === 1 ? 1 : 0);
      const dislikeDelta = (nextVote === -1 ? 1 : 0) - (prevVote === -1 ? 1 : 0);

      const stmts = [
        env.DB.prepare(
          `INSERT INTO game_stats (game_id, plays, likes, dislikes) VALUES (?, 0, MAX(0, ?), MAX(0, ?))
           ON CONFLICT(game_id) DO UPDATE SET
             likes = MAX(0, likes + ?),
             dislikes = MAX(0, dislikes + ?)`
        ).bind(gameId, likeDelta, dislikeDelta, likeDelta, dislikeDelta)
      ];

      if (nextVote === 0) {
        stmts.push(env.DB.prepare('DELETE FROM game_votes WHERE game_id = ? AND voter_id = ?').bind(gameId, voterId));
      } else {
        stmts.push(
          env.DB.prepare(
            `INSERT INTO game_votes (game_id, voter_id, vote) VALUES (?, ?, ?)
             ON CONFLICT(game_id, voter_id) DO UPDATE SET vote = excluded.vote`
          ).bind(gameId, voterId, nextVote)
        );
      }
      await env.DB.batch(stmts);
    }

    const row = await env.DB.prepare('SELECT plays, likes, dislikes FROM game_stats WHERE game_id = ?').bind(gameId).first();
    return json({
      gameId,
      vote: nextVote,
      stats: row || { plays: 0, likes: 0, dislikes: 0 }
    });
  }

  return json({ error: 'Unknown action' }, 400);
}
