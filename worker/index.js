/*
  The one bit of code that runs on Cloudflare's side.

  POST /api/chair            "Pull up a chair" messages, emailed to tapps            (worker/chair.js)
  POST /api/helpers/add      someone suggests a helper for The Helpers                (worker/helpers.js)
  POST /api/helpers/report   someone reports a listing on The Helpers                 (worker/helpers.js)
  once a day                 wipes old emails, sends tapps the Helpers inbox digest  (worker/helpers.js)
  Everything else            is a plain file from dist/, served as-is.

  Settings (Cloudflare dashboard > Workers & Pages > spiteivist > Settings > Variables and Secrets):
    CHAIR_TO          where messages go. Add it as a Secret. It must be a verified address
                      (Email Routing > Destination addresses) on the free plan.
    CHAIR_FROM        the sender, set in wrangler.jsonc. Must be on a domain onboarded to Email Sending.
    TURNSTILE_SECRET  the spam check's secret key (Turnstile). Add it as a Secret.
  Click-by-click: docs/cloudflare-setup.md
*/
import { json } from './lib.js';
import { chair } from './chair.js';
import { addHelper, reportHelper, daily } from './helpers.js';

const routes = {
  '/api/chair': chair,
  '/api/helpers/add': addHelper,
  '/api/helpers/report': reportHelper,
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const route = routes[url.pathname.replace(/\/$/, '')];
    if (route) return route(request, env, ctx);
    if (url.pathname.startsWith('/api/')) return json({ ok: false, error: 'Not found' }, 404);
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(daily(env));
  },
};
