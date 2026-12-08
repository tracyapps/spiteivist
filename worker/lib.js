/*
  Small helpers shared by the Worker's parts. Nothing to edit here.
*/

export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

/* send the visitor on to one of the site's own pages (after a plain HTML form post) */
export const goTo = (request, path) => Response.redirect(new URL(path, request.url).href, 303);

/* trim a value and cut it to a length */
export const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export const looksLikeEmail = s => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);

/* only accept posts sent from this site's own pages */
export function sameSite(request) {
  const origin = request.headers.get('origin');
  return !origin || new URL(origin).host === new URL(request.url).host;
}

/*
  The Turnstile spam check. The form sends a token, and we ask Cloudflare if it's real.
  If TURNSTILE_SECRET isn't set yet (or on a preview), the check is skipped.
*/
export async function humanCheck(env, token, request) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  const ip = request.headers.get('cf-connecting-ip');
  if (ip) body.append('remoteip', ip); // used for this one check only, never stored
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const out = await res.json();
    return !!out.success;
  } catch (err) {
    console.error('turnstile check failed', err?.message || err);
    return false;
  }
}

/* email tapps (CHAIR_TO, a verified address, so this works on the free plan) */
export async function emailTapps(env, { fromName, subject, text, replyTo }) {
  if (!env.CHAIR_TO || !env.EMAIL) return false;
  await env.EMAIL.send({
    to: env.CHAIR_TO,
    from: { email: env.CHAIR_FROM, name: fromName },
    subject: subject.slice(0, 200),
    text,
    ...(replyTo && looksLikeEmail(replyTo) ? { replyTo } : {}),
  });
  return true;
}
