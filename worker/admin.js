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
  GET  /api/admin/log                    who did what, and when
*/
import { parseDocument, Document } from 'yaml';
import { json, clip, sameSite } from './lib.js';
import { REASONS, URGENT, tables } from './helpers.js';

const REPO = 'tracyapps/spiteivist';
const DIR = 'src/content/helpers';

/* ---------- is this really tapps? (Cloudflare Access's signed pass) ---------- */
let certs = null, certsAt = 0;
const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function whoIsIt(request, env) {
  if (!env.ACCESS_TEAM || !env.ACCESS_AUD) return null;
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return null;
  try {
    const [h, p, s] = token.split('.');
    const head = JSON.parse(new TextDecoder().decode(b64url(h)));
    const pass = JSON.parse(new TextDecoder().decode(b64url(p)));
    const iss = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
    const aud = Array.isArray(pass.aud) ? pass.aud : [pass.aud];
    if (pass.iss !== iss || !aud.includes(env.ACCESS_AUD) || pass.exp * 1000 < Date.now()) return null;
    if (!certs || Date.now() - certsAt > 3600_000) {
      certs = await (await fetch(`${iss}/cdn-cgi/access/certs`)).json();
      certsAt = Date.now();
    }
    const jwk = certs.keys.find(k => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(s), new TextEncoder().encode(`${h}.${p}`));
    return ok ? (pass.email || 'someone with access') : null;
  } catch (err) {
    console.error('access check failed', err?.message || err);
    return null;
  }
}

/* ---------- the site's own lists (categories, tags…), from /helpers/lists.json ---------- */
async function lists(request, env) {
  const res = await env.ASSETS.fetch(new Request(new URL('/helpers/lists.json', request.url)));
  return res.json();
}

/* ---------- GitHub: read and write one listing file ---------- */
async function github(env, path, init = {}) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'spiteivist-helpers-dashboard',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  return res;
}
const toB64 = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));

async function readListing(env, id) {
  const res = await github(env, `contents/${DIR}/${id}.yaml?ref=main`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub said ${res.status}`);
  const file = await res.json();
  const text = fromB64(file.content);
  return { sha: file.sha, text, data: parseDocument(text).toJS() };
}

/*
  Writing a listing. An edit only touches the lines that changed, so your own comments and layout in the file stay.
  Short lists are written on one line, [like, this], the same as the hand-made files.
*/
function toYaml(data, beforeText) {
  const doc = beforeText ? parseDocument(beforeText) : new Document({});
  if (!beforeText) doc.commentBefore = ` ${data.name}. Written by the Helpers dashboard; hand edits are welcome too.`;
  for (const key of Object.keys(doc.toJS() || {})) if (!(key in data)) doc.delete(key);
  for (const [key, value] of Object.entries(data)) {
    if (JSON.stringify(doc.toJS()?.[key]) === JSON.stringify(value)) continue; // unchanged: leave it as it was
    const node = doc.createNode(value);
    if (Array.isArray(value) && value.every(v => typeof v !== 'object')) node.flow = true;
    doc.set(key, node);
  }
  return doc.toString({ lineWidth: 0, flowCollectionPadding: false });
}

async function writeListing(env, id, data, message, before) {
  const res = await github(env, `contents/${DIR}/${id}.yaml`, {
    method: 'PUT',
    body: JSON.stringify({ message, content: toB64(toYaml(data, before?.text)), branch: 'main', ...(before ? { sha: before.sha } : {}) }),
  });
  if (!res.ok) throw new Error(`GitHub said ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/* ---------- turning the dashboard's form into a listing, and checking it ---------- */
/* the words for a report's reason, and whether it's urgent, so the dashboard doesn't need its own copy */
const withWords = r => ({ ...r, data: JSON.parse(r.data), reason_label: REASONS[r.reason] || '', urgent: URGENT.includes(r.reason) });

const today = () => new Date().toISOString().slice(0, 10);
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60);

function placeOk(p, states) {
  if (p === 'everywhere' || p === 'online' || states[p]) return true;
  const m = p.match(/^(.+),\s*([A-Z]{2})$/);
  return !!(m && states[m[2]]);
}

function listingFrom(f, l, before) {
  const pick = (name, list) => f.getAll(name).filter(v => list.some(i => i.id === v));
  const data = {
    name: clip(f.get('name'), 200),
    ...(clip(f.get('url'), 500) && { url: clip(f.get('url'), 500) }),
    ...(clip(f.get('phone'), 40) && { phone: clip(f.get('phone'), 40) }),
    ...(clip(f.get('text'), 40) && { text: clip(f.get('text'), 40) }),
    what: clip(f.get('what'), 1500),
    categories: pick('categories', l.categories),
    places: clip(f.get('places'), 2000).split('\n').map(p => p.trim()).filter(Boolean),
    tags: pick('tags', l.tags),
    access: pick('access', l.access),
  };
  const cost = f.get('cost');
  if (l.cost.some(c => c.id === cost)) data.cost = cost;
  const langs = clip(f.get('languages'), 300).split(',').map(s => s.trim()).filter(Boolean);
  if (langs.length) data.languages = langs;
  for (const k of ['hours', 'address']) if (clip(f.get(k), 300)) data[k] = clip(f.get(k), 300);
  data.added = before?.added ?? today();
  if (before?.updated) data.updated = before.updated;
  if (f.get('counts_as_update')) data.updated = today();
  data.checked = f.get('checked_today') || !before ? today() : before.checked;
  // marks: the ones kept, plus a new one if filled in
  const marks = (before?.marks ?? []).filter((_, i) => !f.getAll('remove_mark').includes(String(i)));
  const mk = { kind: f.get('mark_kind'), text: clip(f.get('mark_text'), 600), source: clip(f.get('mark_source'), 500) };
  if (mk.kind && mk.text && mk.source) marks.push({ ...mk, date: today() });
  if (marks.length) data.marks = marks;
  if (f.get('hidden')) data.hidden = true;
  if (!data.tags.length) delete data.tags;
  if (!data.access.length) delete data.access;
  return data;
}

function problems(data, l, f) {
  const out = [];
  if (!data.name) out.push('It needs a name.');
  if (!data.what) out.push('It needs a line about what they do.');
  if (!data.url && !data.phone && !data.text) out.push('It needs a website, phone or text number.');
  if (data.url && !/^https?:\/\/\S+$/.test(data.url)) out.push('The website should start with https://');
  if (!data.categories.length) out.push('Pick at least one kind of help.');
  if (!data.places.length) out.push('It needs at least one place.');
  for (const p of data.places) if (!placeOk(p, l.states)) out.push(`"${p}" isn't a place the site understands. Use everywhere, online, a state code like WI, or City, ST.`);
  if (f.get('mark_kind') && !(f.get('mark_text') && /^https:\/\//.test(f.get('mark_source') || ''))) out.push('A mark needs words and a source link starting with https://');
  return out;
}

/* ---------- the routes ---------- */
export async function admin(request, env, ctx) {
  const who = await whoIsIt(request, env);
  if (!who) return json({ ok: false, error: 'locked', why: env.ACCESS_TEAM ? 'Not signed in.' : 'The dashboard is not set up yet (docs/cloudflare-setup.md, step 9).' }, 401);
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
