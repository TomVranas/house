// House app (house.tomvranas.com): a Cloudflare Worker serving public/ plus /api/house, with a daily run.
// The site sits behind Cloudflare Access (the "Travel + House" app: Tom, Allison and their two phone apps), so every request
// here is already signed in.
import { apiGet, apiPost, daily } from './house.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/house') {
      try {
        if (request.method === 'GET') return await apiGet(request, env);
        if (request.method === 'POST') return await apiPost(request, env);
        return new Response('Method not allowed', { status: 405 });
      } catch (e) {
        return new Response(JSON.stringify({ error: 'Something went wrong.' }), { status: 500, headers: { 'content-type': 'application/json' } });
      }
    }
    // GET /api/session -> {jwt, exp}: the phone apps call this with their service token and keep the result as this site's
    // cookie, so house opens inside the app with no sign-in page. A browser's own session (email in it) is never handed out.
    if (url.pathname === '/api/session') {
      const jwt = request.headers.get('Cf-Access-Jwt-Assertion') || '';
      let p = {};
      try { p = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) {}
      const h = { 'content-type': 'application/json', 'cache-control': 'no-store' };
      if (!p.common_name || p.email) return new Response(JSON.stringify({ error: 'apps only' }), { status: 403, headers: h });
      return new Response(JSON.stringify({ jwt, exp: p.exp || 0 }), { headers: h });
    }
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(request);
  },
  // Daily: on the 1st this sets up the month and its to-dos; every day it picks up what was finished in To-do and acts on the forecast.
  async scheduled(event, env, ctx) { ctx.waitUntil(daily(env)); },
};
