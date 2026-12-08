/*
  The Helpers dashboard's link to the repo: reading and writing listing files on GitHub, and turning a form
  (the dashboard's, or a CSV row) into a listing and checking it. Used by worker/admin.js and worker/import.js.
  Nothing to edit here.
*/
import { parseDocument, Document } from 'yaml';
import { clip } from './lib.js';

export const REPO = 'tracyapps/spiteivist';
export const DIR = 'src/content/helpers';

/* ---------- the site's own lists (categories, tags…), from /helpers/lists.json ---------- */
export async function lists(request, env) {
  const res = await env.ASSETS.fetch(new Request(new URL('/helpers/lists.json', request.url)));
  return res.json();
}

/* ---------- GitHub: read and write one listing file ---------- */
export async function github(env, path, init = {}) {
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
export const toB64 = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
export const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));

export async function readListing(env, id) {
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
export function toYaml(data, beforeText) {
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

export async function writeListing(env, id, data, message, before) {
  const res = await github(env, `contents/${DIR}/${id}.yaml`, {
    method: 'PUT',
    body: JSON.stringify({ message, content: toB64(toYaml(data, before?.text)), branch: 'main', ...(before ? { sha: before.sha } : {}) }),
  });
  if (!res.ok) throw new Error(`GitHub said ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/*
  Several file changes as ONE commit, so the site never builds half-done: changes is a list of
  { path, text } to write, or { path, remove: true } to delete.
*/
export async function commitFiles(env, changes, message) {
  const ok = r => { if (!r.ok) throw new Error(`GitHub said ${r.status}`); return r.json(); };
  const head = await ok(await github(env, 'git/ref/heads/main'));
  const commit = await ok(await github(env, `git/commits/${head.object.sha}`));
  const tree = await ok(await github(env, 'git/trees', {
    method: 'POST',
    body: JSON.stringify({
      base_tree: commit.tree.sha,
      tree: changes.map(c => ({ path: c.path, mode: '100644', type: 'blob', ...(c.remove ? { sha: null } : { content: c.text }) })),
    }),
  }));
  const made = await ok(await github(env, 'git/commits', {
    method: 'POST',
    body: JSON.stringify({ message, tree: tree.sha, parents: [head.object.sha] }),
  }));
  // not forced: if someone else pushed in the meantime, this fails and nothing is lost
  await ok(await github(env, 'git/refs/heads/main', { method: 'PATCH', body: JSON.stringify({ sha: made.sha }) }));
}

/*
  Merging: deletes the old listing's file and adds a line to src/data/helpers-moved.yaml,
  so its old address sends people to the one you kept.
*/
export const MOVED = 'src/data/helpers-moved.yaml';
export async function mergeListings(env, from, into, who) {
  const res = await github(env, `contents/${MOVED}?ref=main`);
  if (!res.ok) throw new Error(`GitHub said ${res.status}`);
  const doc = parseDocument(fromB64((await res.json()).content));
  if (!doc.contents || !doc.contents.items) doc.contents = doc.createNode({});
  doc.contents.flow = false;
  // anything that already pointed at the old one now points at the one you kept
  for (const pair of doc.contents.items) if (String(pair.value) === from) pair.value = doc.createNode(into);
  doc.set(from, into);
  await commitFiles(env, [
    { path: `${DIR}/${from}.yaml`, remove: true },
    { path: MOVED, text: doc.toString({ lineWidth: 0 }) },
  ], `The Helpers: merge ${from} into ${into} (from the dashboard, ${who})`);
}

export const today = () => new Date().toISOString().slice(0, 10);
export const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60);

export function placeOk(p, states) {
  if (p === 'everywhere' || p === 'online' || states[p]) return true;
  const m = p.match(/^(.+),\s*([A-Z]{2})$/);
  return !!(m && states[m[2]]);
}

export function listingFrom(f, l, before) {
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

export function problems(data, l, f) {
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

