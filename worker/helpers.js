/*
  The Helpers' forms: the private inbox behind /helpers/add/ and the Report form on every listing.

  POST /api/helpers/add      someone suggests a new helper
  POST /api/helpers/report   someone reports a listing (correction, unsafe, lost the plot, apartheid…)

  Both are plain HTML form posts, so they work without any of our JavaScript. After saving, the visitor is sent
  to a thank-you page (/helpers/thanks/ or /helpers/reported/), or to /helpers/oops/ or /helpers/not-yet/.

  Where things go: the D1 database bound as DB (see wrangler.jsonc). Nothing here is ever published on its own;
  tapps reads it and decides. Emails to tapps: urgent reports (unsafe, apartheid) right away, everything else in
  one daily digest (see daily() at the bottom, run by the cron in wrangler.jsonc).

  What we keep, and for how long (this is the promise on /helpers/rules/):
    - no IP addresses, no cookies, nothing about the visitor's browser
    - an email address only if they chose to give one, and only for 90 days at most
*/
import { clip, goTo, sameSite, humanCheck, emailTapps, looksLikeEmail } from './lib.js';
import { checkLinks } from './links.js';

const MAX_BODY = 40000; // bytes
const KEEP_EMAIL_DAYS = 90;

/* Report reasons. The words match the Report form on src/pages/helpers/[id].astro. */
export const REASONS = {
  correction: 'Something is wrong',
  'add-info': 'Add info',
  unsafe: 'Unsafe for someone',
  'lost-plot': 'Lost the plot',
  apartheid: 'Supports Israeli apartheid or the genocide of Palestinians',
  spam: 'Spam or fake',
  mine: 'This is my group',
};
export const URGENT = ['unsafe', 'apartheid'];

/* ---------- the database: tables are made the first time they're needed, so there's nothing to set up ---------- */
let ready = false;
export async function tables(db) {
  if (ready) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS inbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,                 -- 'new' (a suggested helper) or 'report'
      helper TEXT,                        -- for reports: the listing's file name, like 'wheap'
      reason TEXT,                        -- for reports: one of REASONS
      data TEXT NOT NULL,                 -- everything else they sent, as JSON
      email TEXT,                         -- only if they gave one; wiped after 90 days or once we're done
      notify INTEGER NOT NULL DEFAULT 0,  -- 1: tell them when it's live
      ask_ok INTEGER NOT NULL DEFAULT 0,  -- 1: OK to email them questions
      status TEXT NOT NULL DEFAULT 'open',-- open, done, rejected, spam
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      closed_at TEXT
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS inbox_status ON inbox (status, created_at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inbox_id INTEGER,
      helper TEXT,
      action TEXT NOT NULL,               -- what happened: received, published, rejected, marked, merged…
      detail TEXT,
      at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`),
  ]);
  ready = true;
}

/* ---------- reading the form ---------- */
const slug = v => (/^[a-z0-9-]{1,60}$/.test(v) ? v : '');
const slugs = (list, max = 30) => [...new Set(list.map(v => slug(String(v))).filter(Boolean))].slice(0, max);
const https = v => (/^https:\/\/\S+$/i.test(v) ? v : '');

async function readForm(request) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > MAX_BODY) return null;
  try { return await request.formData(); } catch { return null; }
}

/* the email bits every form shares: kept only if it looks like an email, and the boxes only count with one */
function contact(f) {
  const email = clip(f.get('email'), 200);
  const ok = looksLikeEmail(email);
  return { email: ok ? email : null, notify: ok && f.get('notify') ? 1 : 0, ask_ok: ok && f.get('ask_ok') ? 1 : 0 };
}

/* checks every form goes through before anything is saved. Returns a page to send them to, or null if all's well. */
async function gate(request, env, f) {
  if (!f) return '/helpers/oops/';
  if (f.get('company')) return 'trap';                      // the hidden spam trap was filled in
  if (!env.DB) return '/helpers/not-yet/';                  // no database yet (or a preview)
  if (!(await humanCheck(env, f.get('cf-turnstile-response'), request))) return '/helpers/oops/';
  return null;
}

/* ---------- POST /api/helpers/add ---------- */
export async function addHelper(request, env, ctx) {
  if (request.method !== 'POST' || !sameSite(request)) return goTo(request, '/helpers/oops/');
  const f = await readForm(request);
  const stop = await gate(request, env, f);
  if (stop === 'trap') return goTo(request, '/helpers/thanks/'); // say thanks, save nothing
  if (stop) return goTo(request, stop);

  const data = {
    name: clip(f.get('name'), 200),
    url: https(clip(f.get('url'), 500)),
    phone: clip(f.get('phone'), 40),
    what: clip(f.get('what'), 1500),
    categories: slugs(f.getAll('categories')),
    places: clip(f.get('places'), 1500).split(/\n|;/).map(p => p.trim()).filter(Boolean).slice(0, 30),
    tags: slugs(f.getAll('tags')),
    access: slugs(f.getAll('access')),
    cost: slug(clip(f.get('cost'), 20)),
    languages: clip(f.get('languages'), 300),
    note: clip(f.get('note'), 3000),
    public: f.get('public') === 'yes',
  };
  if (!data.name || !data.what || !data.places.length || !data.public) return goTo(request, '/helpers/oops/');

  const c = contact(f);
  await tables(env.DB);
  const { meta } = await env.DB
    .prepare('INSERT INTO inbox (kind, data, email, notify, ask_ok) VALUES (?, ?, ?, ?, ?)')
    .bind('new', JSON.stringify(data), c.email, c.notify, c.ask_ok).run();
  await env.DB.prepare('INSERT INTO log (inbox_id, action, detail) VALUES (?, ?, ?)')
    .bind(meta.last_row_id, 'received', `New helper suggested: ${data.name}`).run();
  return goTo(request, '/helpers/thanks/');
}

/* ---------- POST /api/helpers/report ---------- */
export async function reportHelper(request, env, ctx) {
  if (request.method !== 'POST' || !sameSite(request)) return goTo(request, '/helpers/oops/');
  const f = await readForm(request);
  const stop = await gate(request, env, f);
  if (stop === 'trap') return goTo(request, '/helpers/reported/');
  if (stop) return goTo(request, stop);

  const helper = slug(clip(f.get('helper'), 60));
  const reason = REASONS[f.get('reason')] ? f.get('reason') : '';
  if (!helper || !reason) return goTo(request, '/helpers/oops/');
  const data = {
    name: clip(f.get('helper_name'), 200),
    group: reason === 'unsafe' ? clip(f.get('group'), 60) : '',
    details: clip(f.get('details'), 4000),
    source: https(clip(f.get('source'), 500)),
    recordOnly: !!f.get('record_only'), // "just putting this on record, no action right now"
  };

  const c = contact(f);
  await tables(env.DB);
  const { meta } = await env.DB
    .prepare('INSERT INTO inbox (kind, helper, reason, data, email, ask_ok) VALUES (?, ?, ?, ?, ?, ?)')
    .bind('report', helper, reason, JSON.stringify(data), c.email, c.ask_ok).run();
  await env.DB.prepare('INSERT INTO log (inbox_id, helper, action, detail) VALUES (?, ?, ?, ?)')
    .bind(meta.last_row_id, helper, 'received', `Report: ${REASONS[reason]}`).run();

  // unsafe and apartheid reports reach tapps right away; the email goes out after the visitor is already on their way
  if (URGENT.includes(reason)) {
    ctx.waitUntil(emailTapps(env, {
      fromName: 'The Helpers',
      subject: `[Helpers] Urgent report: ${data.name || helper}: ${REASONS[reason]}`,
      text: describe({ id: meta.last_row_id, kind: 'report', helper, reason, data, email: c.email, ask_ok: c.ask_ok, created_at: 'just now' }),
    }).catch(err => console.error('urgent email failed', err?.message || err)));
  }
  return goTo(request, '/helpers/reported/');
}

/* ---------- words for the emails to tapps ---------- */
function describe(row) {
  const d = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
  const site = 'https://spiteivist.com';
  const lines = [];
  if (row.kind === 'report') {
    lines.push(`REPORT: ${REASONS[row.reason] || row.reason}${d.group ? ` (for ${d.group})` : ''}`);
    lines.push(`Listing: ${d.name || row.helper}  ${site}/helpers/${row.helper}/`);
    if (d.recordOnly) lines.push('They said: just putting this on record, no action needed right now.');
    if (d.details) lines.push('', d.details);
    if (d.source) lines.push(`Source: ${d.source}`);
  } else {
    lines.push(`NEW HELPER: ${d.name}`);
    if (d.url) lines.push(`Website: ${d.url}`);
    if (d.phone) lines.push(`Phone: ${d.phone}`);
    lines.push(`What: ${d.what}`);
    lines.push(`Places: ${d.places.join(' · ')}`);
    if (d.categories.length) lines.push(`Kinds of help: ${d.categories.join(', ')}`);
    if (d.tags.length) lines.push(`Suggested tags (check before adding!): ${d.tags.join(', ')}`);
    if (d.access.length) lines.push(`Getting in the door: ${d.access.join(', ')}`);
    if (d.cost) lines.push(`Cost: ${d.cost}`);
    if (d.languages) lines.push(`Also in: ${d.languages}`);
    if (d.note) lines.push('', `Their note: ${d.note}`);
  }
  if (row.email) lines.push('', `Email: ${row.email}${row.notify ? ' (wants to hear when it is live)' : ''}${row.ask_ok ? ' (OK to ask questions)' : ' (did NOT say OK to questions)'}`);
  lines.push(`Sent: ${row.created_at} UTC`);
  if (row.id) lines.push(`Open it in your dashboard: ${site}/admin/item/?id=${row.id}`);
  return lines.join('\n');
}

/* ---------- once a day (the cron in wrangler.jsonc): wipe old emails, check 30 links, send the digest ---------- */
export async function daily(env) {
  if (!env.DB) return;
  await tables(env.DB);

  // keep the promise: emails go after 90 days, and spam goes entirely after 30
  await env.DB.batch([
    env.DB.prepare(`UPDATE inbox SET email = NULL, notify = 0, ask_ok = 0 WHERE email IS NOT NULL AND created_at < datetime('now', ?)`).bind(`-${KEEP_EMAIL_DAYS} days`),
    env.DB.prepare(`DELETE FROM inbox WHERE status = 'spam' AND created_at < datetime('now', '-30 days')`),
  ]);

  // the link check: 30 listings a day (worker/links.js). A problem here never stops the digest.
  const broken = await checkLinks(env).catch(err => { console.error('link check failed', err?.message || err); return []; });

  // one digest email with everything new since the last one (urgent reports were already sent, but repeat them here too)
  const last = (await env.DB.prepare(`SELECT value FROM meta WHERE key = 'digest'`).first('value')) || '1970-01-01 00:00:00';
  const { results } = await env.DB.prepare(`SELECT * FROM inbox WHERE created_at > ? AND status = 'open' ORDER BY id`).bind(last).all();
  if (results.length || broken.length) {
    const reports = results.filter(r => r.kind === 'report').length;
    const text = [
      `${results.length - reports} new helper${results.length - reports === 1 ? '' : 's'} suggested, ${reports} report${reports === 1 ? '' : 's'}${broken.length ? `, ${broken.length} broken link${broken.length === 1 ? '' : 's'}` : ''}.`,
      ...results.map(r => '\n────────────\n' + describe(r)),
      ...(broken.length ? [
        '\n────────────\nLINKS THAT STOPPED WORKING (failed two checks in a row):',
        ...broken.map(b => `- ${b.name}: ${b.url} (${b.detail})\n  Fix it: https://spiteivist.com/admin/listing/?id=${b.helper}`),
      ] : []),
      '\n-- The Helpers on spiteivist.com. Nothing here is public until you publish it. Your dashboard: https://spiteivist.com/admin/',
    ].join('\n');
    const subject = results.length ? `[Helpers] ${results.length} new in the inbox` : `[Helpers] ${broken.length} broken link${broken.length === 1 ? '' : 's'}`;
    const sent = await emailTapps(env, { fromName: 'The Helpers', subject, text }).catch(err => {
      console.error('digest email failed', err?.message || err);
      return false;
    });
    if (!sent) return; // try again tomorrow, with nothing skipped
  }
  await env.DB.prepare(`INSERT INTO meta (key, value) VALUES ('digest', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run();
}
