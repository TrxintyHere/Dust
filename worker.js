// c:\Users\corde\Documents\Dust\worker.js
// Language: JavaScript (ES2022) / Cloudflare Worker + Static Assets / Target: Dust Global API & Frontend

import * as authRegister from './functions/api/auth/register.js';
import * as authLogin from './functions/api/auth/login.js';
import * as authMe from './functions/api/auth/me.js';
import * as dataApi from './functions/api/data.js';
import * as chatApi from './functions/api/chat.js';
import * as gamesApi from './functions/api/games.js';
import * as aiApi from './functions/api/ai.js';
import * as adminApi from './functions/api/admin.js';
import * as presenceApi from './functions/api/presence.js';
import * as reportsApi from './functions/api/reports.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();
    const arg = { request, env, ctx };

    if (path === '/api/auth/register' && method === 'POST') {
      return authRegister.onRequestPost(arg);
    }
    if (path === '/api/auth/login' && method === 'POST') {
      return authLogin.onRequestPost(arg);
    }
    if (path === '/api/auth/me') {
      if (method === 'GET') return authMe.onRequestGet(arg);
      if (method === 'PATCH') return authMe.onRequestPatch(arg);
      if (method === 'POST') return authMe.onRequestPost(arg);
      if (method === 'DELETE') return authMe.onRequestDelete(arg);
    }
    if (path === '/api/data') {
      if (method === 'GET') return dataApi.onRequestGet(arg);
      if (method === 'PUT') return dataApi.onRequestPut(arg);
    }
    if (path === '/api/chat') {
      if (method === 'GET') return chatApi.onRequestGet(arg);
      if (method === 'POST') return chatApi.onRequestPost(arg);
      if (method === 'PATCH') return chatApi.onRequestPatch(arg);
      if (method === 'DELETE') return chatApi.onRequestDelete(arg);
    }
    if (path === '/api/games') {
      if (method === 'GET') return gamesApi.onRequestGet(arg);
      if (method === 'POST') return gamesApi.onRequestPost(arg);
    }
    if (path === '/api/ai' && method === 'POST') {
      return aiApi.onRequestPost(arg);
    }
    if (path === '/api/admin') {
      if (method === 'GET') return adminApi.onRequestGet(arg);
      if (method === 'POST') return adminApi.onRequestPost(arg);
    }
    if (path === '/api/presence') {
      if (method === 'GET') return presenceApi.onRequestGet(arg);
      if (method === 'POST') return presenceApi.onRequestPost(arg);
    }
    if (path === '/api/reports') {
      if (method === 'GET') return reportsApi.onRequestGet(arg);
      if (method === 'POST') return reportsApi.onRequestPost(arg);
      if (method === 'DELETE') return reportsApi.onRequestDelete(arg);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404 });
  }
};
