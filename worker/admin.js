/*
  The Helpers dashboard's back end: everything under /api/admin/.
  The dashboard pages themselves are plain files at /admin/ (src/pages/admin/).

  Who gets in: Cloudflare Access sits in front of /admin/ and /api/admin/ and only lets your email through
  (docs/cloudflare-setup.md, step 9). This file checks Access's signed pass on every request too, so even if
  Access were switched off by mistake, nobody else could read the inbox. If ACCESS_TEAM and ACCESS_AUD aren't set
  (or on a preview), the dashboard stays locked.

  Publishing: the Worker writes the listing's .yaml file into the repo on GitHub (GITHUB_TOKEN, a key that can only
  write to tracyapps/spiteivist). That push rebuilds the site, so a listing goes live a couple of minutes later.

  GET  /api/admin/inbox?status=open      the inbox (open, done, rejected, spam)
  GET  /api/admin/item?id=12             one suggestion or report
  POST /api/admin/item                   change its status (done, rejected, spam, open), or forget their email
  GET  /api/admin/listing?id=wheap       a published listing, read from the repo
  POST /api/admin/publish                write a listing to the repo (new or edited), from the dashboard's form
  POST /api/admin/merge                  merge one listing into another (deletes it, its old address redirects)
  POST /api/admin/import/preview         check a CSV file before importing it (worker/import.js)
  POST /api/admin/import/commit          import the rows you picked, in one commit
  GET  /api/admin/links                  links the weekly check thinks are broken (worker/links.js)
  GET  /api/admin/log                    who did what, and when
*/
import { json, sameSite } from './lib.js';
import { REASONS, URGENT, tables } from './helpers.js';
import { brokenLinks } from './links.js';
import { lists, readListing, writeListing, mergeListings, slugify, listingFrom, problems } from './repo.js';
import { importPreview, importCommit } from './import.js';


/* ---------- is this really tapps? (Cloudflare Access's signed pass) ----------
  Access hands the Worker a signed pass on every request it lets through: in a header, and in the CF_Authorization
  cookie. We check the signature against Access's own public keys, that it's from your team (ACCESS_TEAM), for your
  Access app (ACCESS_AUD), and not expired. Either answers { who } or { why } (why it said no, in plain words).
  Forgiving on purpose: ACCESS_TEAM can be "therealtapps" or the whole team domain, and ACCESS_AUD can hold several
  AUD tags separated by commas (if /admin and /api/admin ended up as two Access apps).
*/
let certs = null, certsAt = 0;
const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cookie = (request, name) => (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(`${name}=`))?.slice(name.length + 1);
async function keys(iss, fresh) {
  if (fresh || !certs || Date.now() - certsAt > 3600_000) {
    certs = await (await fetch(`${iss}/cdn-cgi/access/certs`)).json();
    certsAt = Date.now();
  }
  return certs.keys || [];
}
async function whoIsIt(request, env) {
  const team = String(env.ACCESS_TEAM || '').trim().replace(/^https?:\/\//, '').replace(/\.cloudflareaccess\.com.*$/i, '').toLowerCase();
  const auds = String(env.ACCESS_AUD || '').split(/[\s,]+/).filter(Boolean);
  if (!team || !auds.length) return { why: 'The dashboard is not set up yet: ACCESS_TEAM or ACCESS_AUD is missing (docs/cloudflare-setup.md, step 9B).' };
  const token = request.headers.get('cf-access-jwt-assertion') || cookie(request, 'CF_Authorization');
  if (!token) return { why: 'No Cloudflare Access sign-in came with this page. Check that your Access app covers both spiteivist.com/admin and spiteivist.com/api/admin (step 9A), then reload.' };
  try {
    const [h, p, s] = token.split('.');
    const head = JSON.parse(new TextDecoder().decode(b64url(h)));
    const pass = JSON.parse(new TextDecoder().decode(b64url(p)));
    const iss = `https://${team}.cloudflareaccess.com`;
    const aud = Array.isArray(pass.aud) ? pass.aud : [pass.aud];
    if (pass.iss !== iss) return { why: `You're signed in through ${String(pass.iss).replace(/^https:\/\//, '')}, but ACCESS_TEAM says ${team}. Set ACCESS_TEAM to the first part of that address.` };
    if (!aud.some(a => auds.includes(a))) return { why: "You're signed in, but for a different Access app than ACCESS_AUD. Copy the AUD tag again: Zero Trust, Access controls, Applications, your app, Edit, Additional settings." };
    if (pass.exp * 1000 < Date.now()) return { why: 'Your sign-in ran out. Reload the page to sign in again.' };
    let jwk = (await keys(iss)).find(k => k.kid === head.kid);
    if (!jwk) jwk = (await keys(iss, true)).find(k => k.kid === head.kid); // Access changes its keys now and then
    if (!jwk) return { why: "Your sign-in pass couldn't be checked. Reload the page to sign in again." };
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(s), new TextEncoder().encode(`${h}.${p}`));
    return ok ? { who: pass.email || 'someone with access' } : { why: "Your sign-in pass didn't check out. Reload the page to sign in again." };
  } catch (err) {
    console.error('access check failed', err?.message || err);
    return { why: "Your sign-in pass couldn't be read. Reload the page to sign in again." };
  }
}

/* the words for a report's reason, and whether it's urgent, so the dashboard doesn't need its own copy */
const withWords = r => ({ ...r, data: JSON.parse(r.data), reason_label: REASONS[r.reason] || '', urgent: URGENT.includes(r.reason) });

/* ---------- the routes ---------- */
export async function admin(request, env, ctx) {
  const pass = await whoIsIt(request, env);
  if (!pass.who) return json({ ok: false, error: 'locked', why: pass.why }, 401);
  const who = pass.who;
  if (!env.DB) return json({ ok: false, error: 'The inbox database is not connected.' }, 503);
  if (request.method === 'POST' && !sameSite(request)) return json({ ok: false, error: 'Wrong site' }, 403);
  await tables(env.DB);
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/admin\/?/, '').replace(/\/$/, '');
  const db = env.DB;
  const log = (action, detail, inbox_id = null, helper = null) =>
    db.prepare('INSERT INTO log (inbox_id, helper, action, detail) VALUES (?, ?, ?, ?)').bind(inbox_id, helper, action, `${detail} (${who})`).run();

  try {
    if (request.method === 'GET' && path === 'inbox') {
      const status = ['open', 'done', 'rejected', 'spam'].includes(url.searchParams.get('status')) ? url.searchParams.get('status') : 'open';
      const { results } = await db.prepare('SELECT id, kind, helper, reason, data, email IS NOT NULL AS has_email, notify, ask_ok, status, created_at FROM inbox WHERE status = ? ORDER BY id DESC LIMIT 300').bind(status).all();
      const counts = await db.prepare('SELECT status, COUNT(*) AS n FROM inbox GROUP BY status').all();
      return json({ ok: true, who, items: results.map(withWords), counts: Object.fromEntries(counts.results.map(c => [c.status, c.n])) });
    }

    if (request.method === 'GET' && path === 'item') {
      const row = await db.prepare('SELECT * FROM inbox WHERE id = ?').bind(Number(url.searchParams.get('id'))).first();
      if (!row) return json({ ok: false, error: 'No such item' }, 404);
      return json({ ok: true, who, item: withWords(row) });
    }

    if (request.method === 'POST' && path === 'item') {
      const f = await request.formData();
      const id = Number(f.get('id'));
      const action = f.get('action');
      if (action === 'forget-email') {
        await db.prepare('UPDATE inbox SET email = NULL, notify = 0, ask_ok = 0 WHERE id = ?').bind(id).run();
        await log('forgot email', 'Email deleted', id);
      } else if (['done', 'rejected', 'spam', 'open'].includes(action)) {
        // closing something also deletes the email on it, unless a thank-you is still owed
        const closing = action !== 'open';
        await db.prepare(`UPDATE inbox SET status = ?, closed_at = ${closing ? "datetime('now')" : 'NULL'}${closing ? ', email = CASE WHEN notify = 1 AND ? = \'done\' THEN email ELSE NULL END' : ''} WHERE id = ?`)
          .bind(...(closing ? [action, action, id] : [action, id])).run();
        await log(action, `Marked ${action}`, id);
      } else return json({ ok: false, error: 'Unknown action' }, 400);
      const back = String(f.get('back') || '');
      return Response.redirect(new URL(back.startsWith('/admin/') ? back : '/admin/', request.url).href, 303);
    }

    if (request.method === 'GET' && path === 'listing') {
      if (!env.GITHUB_TOKEN) return json({ ok: false, error: 'Publishing is not set up yet (GITHUB_TOKEN, step 9).' }, 503);
      const id = slugify(url.searchParams.get('id') || '');
      const found = id && await readListing(env, id);
      if (!found) return json({ ok: false, error: 'No such listing' }, 404);
      return json({ ok: true, who, id, listing: found.data });
    }

    if (request.method === 'POST' && path === 'publish') {
      if (!env.GITHUB_TOKEN) return json({ ok: false, error: 'Publishing is not set up yet (GITHUB_TOKEN, step 9).' }, 503);
      const f = await request.formData();
      const l = await lists(request, env);
      const editing = slugify(f.get('editing') || '');
      const id = editing || slugify(f.get('file') || f.get('name'));
      if (!id) return json({ ok: false, problems: ['It needs a file name.'] }, 400);
      const before = await readListing(env, id);
      if (!editing && before) return json({ ok: false, problems: [`There's already a listing called "${id}". Pick another file name, or edit that one.`] }, 409);
      const data = listingFrom(f, l, before?.data);
      const bad = problems(data, l, f);
      if (bad.length) return json({ ok: false, problems: bad }, 400);
      await writeListing(env, id, data, `The Helpers: ${editing ? 'update' : 'add'} ${data.name} (from the dashboard)`, before);

      const inboxId = Number(f.get('inbox_id')) || null;
      await log(editing ? 'updated' : 'published', `${editing ? 'Updated' : 'Published'} ${data.name}`, inboxId, id);
      let thanks = null;
      if (inboxId) {
        const row = await db.prepare('SELECT email, notify FROM inbox WHERE id = ?').bind(inboxId).first();
        await db.prepare(`UPDATE inbox SET status = 'done', closed_at = datetime('now'), helper = ?, email = CASE WHEN notify = 1 THEN email ELSE NULL END WHERE id = ?`).bind(id, inboxId).run();
        if (row?.email && row.notify) thanks = await thankYou(env, row.email, data, id, inboxId, log, db);
      }
      return json({ ok: true, id, page: `/helpers/${id}/`, thanks });
    }

    if (request.method === 'POST' && path === 'merge') {
      if (!env.GITHUB_TOKEN) return json({ ok: false, error: 'Publishing is not set up yet (GITHUB_TOKEN, step 9).' }, 503);
      const f = await request.formData();
      const from = slugify(f.get('from') || '');
      const into = slugify(f.get('into') || '');
      if (!from || !into || from === into) return json({ ok: false, problems: ['Pick the listing to keep.'] }, 400);
      const [a, b] = await Promise.all([readListing(env, from), readListing(env, into)]);
      if (!a || !b) return json({ ok: false, problems: [`Couldn't find ${!a ? from : into}.yaml in the repo.`] }, 404);
      await mergeListings(env, from, into, who);
      await db.prepare('UPDATE inbox SET helper = ? WHERE helper = ?').bind(into, from).run();
      await db.prepare('DELETE FROM links WHERE helper = ?').bind(from).run().catch(() => {});
      await log('merged', `Merged ${a.data.name} into ${b.data.name}`, null, into);
      return json({ ok: true, id: into, page: `/helpers/${into}/` });
    }

    if (request.method === 'POST' && (path === 'import/preview' || path === 'import/commit')) {
      if (!env.GITHUB_TOKEN) return json({ ok: false, error: 'Publishing is not set up yet (GITHUB_TOKEN, step 9).' }, 503);
      const l = await lists(request, env);
      if (path === 'import/preview') return importPreview(request, env, l);
      const res = await importCommit(request, env, l, who);
      const out = await res.clone().json();
      if (out.ok) await log('imported', `Imported ${out.added} new, ${out.replaced} replaced, from a spreadsheet`, null, null);
      return res;
    }

    if (request.method === 'GET' && path === 'links') {
      return json({ ok: true, who, links: await brokenLinks(db) });
    }

    if (request.method === 'GET' && path === 'log') {
      const { results } = await db.prepare('SELECT * FROM log ORDER BY id DESC LIMIT 300').all();
      return json({ ok: true, who, log: results });
    }
    return json({ ok: false, error: 'Not found' }, 404);
  } catch (err) {
    console.error('admin failed', err?.message || err);
    return json({ ok: false, error: String(err?.message || err).slice(0, 300) }, 500);
  }
}

/*
  The thank-you to whoever suggested a helper, once it's live.
  On Cloudflare's free plan, the Worker can only email you, so the dashboard shows a "Send thank-you" button that
  opens your own mail app with this note written. If you move to Workers Paid, set THANK_YOU_AUTO to "on" and it
  sends by itself. Either way, their email is deleted once the thank-you is handled.
*/
async function thankYou(env, to, data, id, inboxId, log, db) {
  const page = `https://spiteivist.com/helpers/${id}/`;
  const subject = `${data.name} is on The Helpers now`;
  const body = `Thank you for telling us about ${data.name}. They're on the list now, where people can find them when they need help:\n\n${page}\n\nIt can take a couple of minutes to show up.\n\nLook for the helpers. Thanks for being one.\n\nSpiteivist\n\n(We've now deleted your email address. You won't hear from us again unless you write.)`;
  if (env.THANK_YOU_AUTO === 'on' && env.EMAIL) {
    try {
      await env.EMAIL.send({ to, from: { email: env.CHAIR_FROM, name: 'The Helpers' }, subject, text: body });
      await db.prepare('UPDATE inbox SET email = NULL, notify = 0, ask_ok = 0 WHERE id = ?').bind(inboxId).run();
      await log('thanked', 'Thank-you sent automatically, email deleted', inboxId, id);
      return { sent: true };
    } catch (err) {
      console.error('thank-you failed', err?.message || err);
    }
  }
  return { sent: false, to, subject, body };
}
