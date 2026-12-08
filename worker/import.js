/*
  Bulk import from a spreadsheet (CSV), for the dashboard's Import page (/admin/import/).

  1. POST /api/admin/import/preview  with the file. Nothing is saved: every row comes back checked, with
     what's wrong with it, and whether it looks like a helper that's already listed (same name or web page).
  2. POST /api/admin/import/commit   with the rows you picked. They're all written to the repo in ONE commit,
     so the site rebuilds once, with all of them.

  The columns are the same as the download at /helpers/helpers.csv, so you can export, fix things in a spreadsheet,
  and import it back. Lists (categories, places, tags…) are separated with semicolons, and can use the words
  ("Food") or the short ids ("food"). Marks are never imported: those only go on through the listing form.
*/
import { json } from './lib.js';
import { github, readListing, commitFiles, toYaml, DIR, today, slugify, listingFrom, problems } from './repo.js';

const MAX_BYTES = 1_000_000;
const MAX_ROWS = 500;
const MAX_REPLACE = 30; // replacing reads each old file first, and the free plan allows 50 outside calls per request

/* ---------- reading a CSV file (quotes, commas and line breaks inside quotes all work) ---------- */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

/* ---------- matching what people type to the site's lists ---------- */
const sameName = s => String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
const samePage = u => { try { const x = new URL(u); return (x.host.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '')).toLowerCase(); } catch { return ''; } };
const split = s => String(s || '').split(/[;\n]/).map(x => x.trim()).filter(Boolean);
// "Food" or "food" -> "food". Anything that matches nothing is kept, so the check below can name it.
const toIds = (values, list) => values.map(v => list.find(i => i.id === v.toLowerCase() || i.label.toLowerCase() === v.toLowerCase())?.id ?? `?${v}`);
// "Wisconsin" -> "WI", "Milwaukee, Wisconsin" -> "Milwaukee, WI", "anywhere" -> "everywhere"
function tidyPlace(p, states) {
  const byName = n => Object.keys(states).find(c => states[c].toLowerCase() === n.trim().toLowerCase());
  if (/^(anywhere|everywhere|nationwide|national|usa?|united states)\b/i.test(p)) return 'everywhere';
  if (/^(online|by phone|virtual|remote)\b/i.test(p)) return 'online';
  if (states[p.toUpperCase()]) return p.toUpperCase();
  if (byName(p)) return byName(p);
  const m = p.match(/^(.+),\s*(.+)$/);
  const code = m && (states[m[2].trim().toUpperCase()] ? m[2].trim().toUpperCase() : byName(m[2]));
  return code ? `${m[1].trim()}, ${code}` : p;
}

/* a listing (plain object) -> the same form fields the dashboard's listing form sends, so one set of checks covers both */
function toForm(d) {
  const f = new FormData();
  for (const k of ['name', 'url', 'phone', 'text', 'what', 'hours', 'address', 'cost']) f.set(k, d[k] ?? '');
  f.set('places', (d.places || []).join('\n'));
  f.set('languages', (d.languages || []).join(', '));
  for (const k of ['categories', 'tags', 'access']) for (const v of d[k] || []) f.append(k, v);
  if (d.hidden) f.set('hidden', '1');
  return f;
}

/* one CSV row -> a listing, its problems, and its source note */
function fromRow(cols, cells, l) {
  const r = Object.fromEntries(cols.map((c, i) => [c, (cells[i] ?? '').trim()]));
  const d = {
    name: r.name, url: r.url, phone: r.phone, text: r.text, what: r.what, hours: r.hours, address: r.address,
    categories: toIds(split(r.categories), l.categories),
    tags: toIds(split(r.tags), l.tags),
    access: toIds(split(r.access), l.access),
    cost: r.cost ? toIds([r.cost], l.cost)[0] : '',
    places: split(r.places).map(p => tidyPlace(p, l.states)),
    languages: String(r.languages || '').split(/[;,]/).map(s => s.trim()).filter(Boolean),
  };
  const bad = [];
  for (const k of ['categories', 'tags', 'access']) {
    const unknown = d[k].filter(v => v.startsWith('?')).map(v => v.slice(1));
    if (unknown.length) bad.push(`Not on the ${k} list: ${unknown.join(', ')}`);
    d[k] = d[k].filter(v => !v.startsWith('?'));
  }
  if (d.cost?.startsWith('?')) { bad.push(`Cost should be free, sliding, donation or paid, not "${d.cost.slice(1)}"`); d.cost = ''; }
  const checked = /^\d{4}-\d{2}-\d{2}$/.test(r.checked || '') ? r.checked : '';
  return { r, d, bad, checked, source: r.source || r.notes || '' };
}

/* the files already in the repo, by name, in one call */
async function filesNow(env) {
  const res = await github(env, `contents/${DIR}?ref=main`);
  if (!res.ok) throw new Error(`GitHub said ${res.status}`);
  return new Set((await res.json()).map(f => f.name.replace(/\.ya?ml$/, '')).filter(n => !n.startsWith('_')));
}

/* ---------- 1. check the file ---------- */
export async function importPreview(request, env, l) {
  const f = await request.formData();
  const file = f.get('file');
  if (!file || typeof file === 'string') return json({ ok: false, error: 'Pick a CSV file first.' }, 400);
  if (file.size > MAX_BYTES) return json({ ok: false, error: 'That file is over 1 MB. Split it into smaller files.' }, 400);
  const rows = parseCsv(await file.text());
  if (rows.length < 2) return json({ ok: false, error: 'That file has no rows under the header.' }, 400);
  const cols = rows[0].map(c => c.trim().toLowerCase());
  if (!cols.includes('name')) return json({ ok: false, error: 'The first row needs the column names, with at least "name". Start from the template.' }, 400);
  if (rows.length - 1 > MAX_ROWS) return json({ ok: false, error: `That's ${rows.length - 1} rows. Up to ${MAX_ROWS} at a time, please.` }, 400);

  const existing = await filesNow(env);
  const byName = new Map(l.helpers.map(h => [sameName(h.name), h]));
  const byPage = new Map(l.helpers.filter(h => h.url).map(h => [samePage(h.url), h]));
  const taken = new Set(existing);
  const inFile = new Map();
  const out = rows.slice(1).map((cells, i) => {
    const { r, d, bad, checked, source } = fromRow(cols, cells, l);
    const data = listingFrom(toForm(d), l, null);
    const issues = [...bad, ...problems(data, l, new FormData())];
    // already listed? the same checks the build runs
    const twin = byName.get(sameName(d.name)) || (d.url && byPage.get(samePage(d.url)));
    const dupe = twin ? { id: twin.id, name: twin.name } : null;
    // a repeat inside this same file
    const key = sameName(d.name);
    if (key && inFile.has(key)) issues.push(`Same name as row ${inFile.get(key)} in this file.`);
    if (key) inFile.set(key, i + 2);
    // a file name nobody has yet
    const base = slugify(r.id || d.name) || `helper-${i + 2}`;
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    return { row: i + 2, id, data: { ...d, checked }, source, issues, dupe };
  });
  return json({ ok: true, rows: out, count: out.length });
}

/* ---------- 2. write the picked rows ---------- */
export async function importCommit(request, env, l, who) {
  const body = await request.json().catch(() => null);
  const picked = Array.isArray(body?.rows) ? body.rows.slice(0, MAX_ROWS) : [];
  if (!picked.length) return json({ ok: false, problems: ['Pick at least one row to import.'] }, 400);
  const replacing = picked.filter(p => p.replace);
  if (replacing.length > MAX_REPLACE) return json({ ok: false, problems: [`Up to ${MAX_REPLACE} replacements per import. Import the rest in another go.`] }, 400);

  const existing = await filesNow(env);
  const changes = [];
  const bad = [];
  const ids = new Set();
  for (const p of picked) {
    const id = slugify(p.replace || p.id || '');
    if (!id || ids.has(id)) { bad.push(`Row ${p.row}: no file name, or the same one as another row.`); continue; }
    ids.add(id);
    if (!p.replace && existing.has(id)) { bad.push(`Row ${p.row}: there's already a ${id}.yaml. Check the file again.`); continue; }
    const before = p.replace ? await readListing(env, id) : null;
    if (p.replace && !before) { bad.push(`Row ${p.row}: couldn't find ${id}.yaml to replace.`); continue; }
    const d = { ...(p.data || {}), hidden: before?.data.hidden };
    const data = listingFrom(toForm(d), l, before?.data);
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.data?.checked || '') && p.data.checked <= today()) data.checked = p.data.checked;
    const issues = problems(data, l, new FormData());
    if (issues.length) { bad.push(`Row ${p.row}: ${issues.join(' ')}`); continue; }
    let text = toYaml(data, before?.text);
    // where the row says it came from goes in a comment at the top: handy later, never shown on the site
    const source = String(p.source || '').replace(/[\r\n]+/g, ' ').slice(0, 500);
    if (source && !before) text = `# source: ${source}\n${text}`;
    changes.push({ path: `${DIR}/${id}.yaml`, text });
  }
  if (bad.length) return json({ ok: false, problems: bad }, 400);
  const added = changes.length - replacing.length;
  await commitFiles(env, changes, `The Helpers: import ${added} new${replacing.length ? `, ${replacing.length} replaced` : ''} (from the dashboard, ${who})`);
  return json({ ok: true, added, replaced: replacing.length, ids: [...ids] });
}
