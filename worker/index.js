/*
  The one bit of code that runs on Cloudflare's side.

  POST /api/chair   receives a "Pull up a chair" message from the site and emails it to tapps.
  Everything else   is a plain file from dist/, served as-is.

  Settings (Cloudflare dashboard > Workers & Pages > spiteivist > Settings > Variables and Secrets):
    CHAIR_TO    where messages go. Add it as a Secret. It must be a verified address
                (Email Routing > Destination addresses) on the free plan.
    CHAIR_FROM  the sender, set in wrangler.jsonc. Must be on a domain onboarded to Email Sending.
*/

const TYPES = { zine: 'Zine', network: 'Podcast network', wallpaper: 'Wallpaper', link: 'Link or resource', correction: 'Fix', help: 'Help', other: 'Other' };
const MAX_BODY = 20000; // bytes; the form caps the message at 5,000 characters

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const looksLikeEmail = s => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);

async function chair(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Use POST' }, 405);

  // only accept messages sent from this site's own pages
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false, error: 'Wrong origin' }, 403);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ ok: false, error: 'Too long' }, 413);
  let d;
  try { d = JSON.parse(raw); } catch { return json({ ok: false, error: 'Not JSON' }, 400); }

  if (d.website) return json({ ok: true }); // the hidden spam trap was filled in: say thanks, send nothing

  const m = {
    type: TYPES[d.type] ? d.type : 'other',
    about: clip(d.about, 200),
    name: clip(d.name, 100),
    contact: clip(d.contact, 200),
    link: clip(d.link, 500),
    message: clip(d.message, 5000),
  };
  if (!m.message) return json({ ok: false, error: 'Empty message' }, 400);
  if (m.link && !/^https:\/\//i.test(m.link)) m.link = '';

  if (!env.CHAIR_TO || !env.EMAIL) return json({ ok: false, error: 'Sending is not set up yet' }, 503);

  const lines = [`Type:    ${TYPES[m.type]}`];
  if (m.about) lines.push(`About:   ${m.about}`);
  if (m.name) lines.push(`From:    ${m.name}`);
  if (m.contact) lines.push(`Contact: ${m.contact}`);
  if (m.link) lines.push(`Link:    ${m.link}`);
  lines.push('', m.message, '', '-- Sent from Pull up a chair on spiteivist.com');
  const text = lines.join('\n');

  try {
    await env.EMAIL.send({
      to: env.CHAIR_TO,
      from: { email: env.CHAIR_FROM, name: 'Pull up a chair' },
      subject: `[Spiteivist] ${TYPES[m.type]}${m.about ? ': ' + m.about : ''}${m.name ? ' (from ' + m.name + ')' : ''}`.slice(0, 200),
      text,
      ...(looksLikeEmail(m.contact) ? { replyTo: m.contact } : {}),
    });
    return json({ ok: true });
  } catch (err) {
    console.error('chair send failed', err?.code || '', err?.message || err);
    return json({ ok: false, error: 'Could not send' }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/chair' || url.pathname === '/api/chair/') return chair(request, env);
    if (url.pathname.startsWith('/api/')) return json({ ok: false, error: 'Not found' }, 404);
    return env.ASSETS.fetch(request);
  },
};
