/*
  The link check: makes sure each helper's website still opens.

  It runs as part of the daily job (worker/helpers.js), checking the 30 listings that were checked longest ago, so the
  whole list gets a turn every few days without going over Cloudflare's free-plan limit (50 outside calls per run).
  A link only counts as broken after it fails twice in a row, on two different days, because sites go down for an
  hour all the time. Broken ones go in your morning digest once, and stay on the dashboard's Listings page until they
  work again or the listing changes.

  "Couldn't tell" isn't broken: lots of sites (Facebook, Instagram, anything behind a bot wall) turn away checkers
  like this one with a 403 or 429. Those are left alone.
*/

const PER_DAY = 30;
const WAIT = 8000; // ms before giving up on a slow site

let ready = false;
async function table(db) {
  if (ready) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS links (
    helper TEXT PRIMARY KEY,           -- the listing's file name
    url TEXT NOT NULL,
    result TEXT,                       -- ok, broken, unsure
    detail TEXT,                       -- like "404" or "no answer"
    fails INTEGER NOT NULL DEFAULT 0,  -- broken this many checks in a row
    checked_at TEXT
  )`).run();
  ready = true;
}

async function check(url) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(WAIT),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; spiteivist-helpers-link-check; +https://spiteivist.com/helpers/rules/)' },
    });
    res.body?.cancel();
    if (res.ok) return ['ok', String(res.status)];
    if ([401, 403, 405, 429, 999].includes(res.status)) return ['unsure', String(res.status)];
    return ['broken', String(res.status)];
  } catch (err) {
    return ['broken', err?.name === 'TimeoutError' ? 'no answer' : "couldn't connect"];
  }
}

/* run by daily(): returns the links that just became broken, for the digest */
export async function checkLinks(env) {
  await table(env.DB);
  const lists = await (await env.ASSETS.fetch(new Request('https://spiteivist.com/helpers/lists.json'))).json();
  const live = lists.helpers.filter(h => h.url);
  const { results } = await env.DB.prepare('SELECT helper, url, fails, checked_at FROM links').all();
  const before = new Map(results.map(r => [r.helper, r]));

  // listings that were taken off, or lost their website, drop out of the table
  const ids = new Set(live.map(h => h.id));
  for (const r of results) if (!ids.has(r.helper)) await env.DB.prepare('DELETE FROM links WHERE helper = ?').bind(r.helper).run();

  // the ones never checked first, then the ones checked longest ago
  const turn = live
    .map(h => ({ ...h, last: before.get(h.id)?.url === h.url ? before.get(h.id).checked_at || '' : '' }))
    .sort((a, b) => a.last.localeCompare(b.last))
    .slice(0, PER_DAY);

  const newlyBroken = [];
  for (const h of turn) {
    const [result, detail] = await check(h.url);
    const prev = before.get(h.id);
    const fails = result === 'broken' ? (prev?.url === h.url ? prev.fails : 0) + 1 : result === 'ok' ? 0 : prev?.fails ?? 0;
    await env.DB.prepare(`INSERT INTO links (helper, url, result, detail, fails, checked_at) VALUES (?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(helper) DO UPDATE SET url = excluded.url, result = excluded.result, detail = excluded.detail, fails = excluded.fails,
      checked_at = excluded.checked_at`)
      .bind(h.id, h.url, result, detail, fails).run();
    if (fails === 2) newlyBroken.push // only the day it tips over, so each one is in the digest once({ helper: h.id, name: h.name, url: h.url, detail });
  }
  return newlyBroken;
}

/* for the dashboard: everything currently counted as broken */
export async function brokenLinks(db) {
  await table(db);
  const { results } = await db.prepare('SELECT helper, url, detail, fails, checked_at FROM links WHERE fails >= 2 ORDER BY helper').all();
  return results;
}
