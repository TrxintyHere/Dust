// c:\Users\corde\Documents\Dust\functions\api\ai.js
// Language: JavaScript (ES2022) / Cloudflare Workers AI / Route: POST /api/ai

import { json, getSessionUser } from './_util.js';

const MODEL_MAP = {
  'Llama 3.3 70B': '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  'Llama 3.1 8B Fast': '@cf/meta/llama-3.1-8b-instruct-fast',
  'Qwen 2.5 Coder 32B': '@cf/qwen/qwen2.5-coder-32b-instruct'
};

const SYSTEM_PROMPTS = {
  'Llama 3.3 70B': 'You are Dust AI, a sharp, helpful, concise assistant for schoolwork, writing, studying, and general questions. Keep answers clear and well-structured.',
  'Llama 3.1 8B Fast': 'You are Dust AI Fast, a quick and concise assistant. Give direct, clear, accurate answers without fluff.',
  'Qwen 2.5 Coder 32B': 'You are Dust AI Coder, an expert programming, math, and technical assistant. Provide clean, working code and clear explanations.'
};

export async function onRequestPost({ request, env }) {
  if (!env || !env.AI) {
    return json({ error: 'Cloudflare Workers AI binding (AI) is not active yet.' }, 503);
  }
  const auth = await getSessionUser(env, request);
  if (!auth) {
    return json({ error: 'Sign in to use Dust AI.' }, 401);
  }

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON.' }, 400); }

  const modelLabel = MODEL_MAP[body.model] ? body.model : 'Llama 3.3 70B';
  const cfModel = MODEL_MAP[modelLabel];
  const rawMsgs = Array.isArray(body.messages) ? body.messages : [];

  const history = rawMsgs
    .slice(-14)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
    .map((m) => ({ role: m.role, content: m.text.slice(0, 4000) }));

  if (!history.length) {
    return json({ error: 'Message is required.' }, 400);
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPTS[modelLabel] },
    ...history
  ];

  async function runModel(id) {
    const res = await env.AI.run(id, {
      messages,
      max_tokens: 1024,
      temperature: 0.7
    });
    if (typeof res === 'string') return res;
    if (res && typeof res.response === 'string') return res.response;
    if (res?.choices?.[0]?.message?.content) return res.choices[0].message.content;
    throw new Error('Empty model response');
  }

  try {
    const reply = await runModel(cfModel);
    return json({ model: modelLabel, reply });
  } catch (primaryErr) {
    // Automatic fallback to Llama 3.1 8B if the larger model hits capacity
    try {
      const reply = await runModel('@cf/meta/llama-3.1-8b-instruct');
      return json({ model: 'Llama 3.1 8B Fast', reply });
    } catch (fallbackErr) {
      return json({ error: primaryErr.message || fallbackErr.message || 'AI request failed.' }, 502);
    }
  }
}
