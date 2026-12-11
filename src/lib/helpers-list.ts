/*
  The Helpers, sorted for showing: by place (anywhere, online, then each state), and in the shape
  the Receipt's "Help near you" box expects. Nothing to edit here; listings live in src/content/helpers/.
*/
import { getCollection, type CollectionEntry } from 'astro:content';
import { parse } from 'yaml';
import { settings, parsePlace, stateNames, category, placeInfo, zipTableReady, type Place } from './helpers';
import movedRaw from '../data/helpers-moved.yaml?raw';

export type Helper = CollectionEntry<'helpers'>;

/* every listing that isn't hidden, A to Z. The first time, it also runs the duplicate check below. */
let checked: Promise<void> | null = null;
export async function getHelpers() {
  checked ??= checkDuplicates();
  await checked;
  const all = await getCollection('helpers', h => !h.data.hidden);
  return all.sort((a, b) => a.data.name.localeCompare(b.data.name, 'en', { sensitivity: 'base' }));
}

export const placesOf = (h: Helper) => h.data.places.map(p => parsePlace(p)!) as Place[];

/* lower case, no punctuation, single spaces: "Milwaukee, WI" -> "milwaukee wi" (same as the browser scripts) */
export const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/*
  Groups for the directory page: "Anywhere in the US", "Online or by phone", then one per state, A to Z.
  A listing that serves several states shows up in each of them, once.
  Each entry carries what the search needs to match a city, nickname or ZIP in that state.
*/
export type Entry = { helper: Helper; scope: 'all' | 'state' | 'city'; cities: string[]; names: string[]; zips: string[]; where: string };
export type Group = { key: string; label: string; state?: string; entries: Entry[] };

export function groupHelpers(helpers: Helper[]): Group[] {
  const groups = new Map<string, Group>();
  const get = (key: string, label: string, state?: string) => {
    if (!groups.has(key)) groups.set(key, { key, label, state, entries: [] });
    return groups.get(key)!;
  };
  for (const helper of helpers) {
    const places = placesOf(helper);
    const where = places.map(p => p.label).join(' · ');
    for (const p of places) {
      if (p.kind === 'everywhere' || p.kind === 'online') get(p.key, p.label).entries.push({ helper, scope: 'all', cities: [], names: [], zips: [], where });
    }
    const states = [...new Set(places.flatMap(p => (p.kind === 'state' || p.kind === 'city') ? [p.state] : []))];
    for (const st of states) {
      const statewide = places.some(p => p.kind === 'state' && p.state === st);
      const cities = places.filter((p): p is Extract<Place, { kind: 'city' }> => p.kind === 'city' && p.state === st);
      const extra = cities.map(c => placeInfo(c.key));
      get(st, stateNames[st], st).entries.push({
        helper, where,
        scope: statewide ? 'state' : 'city',
        cities: cities.map(c => c.label),
        names: [...cities.map(c => clean(c.city)), ...extra.flatMap(x => (x.names ?? []).map(clean))],
        zips: [...(statewide ? placeInfo(st).zips ?? [] : []), ...extra.flatMap(x => x.zips ?? [])],
      });
    }
  }
  const order = (g: Group) => g.key === 'everywhere' ? '0' : g.key === 'online' ? '1' : `2${g.label}`;
  return [...groups.values()].sort((a, b) => order(a).localeCompare(order(b)));
}

/* What people can pick from in the "Where?" box: every state, plus each city we list */
export function whereSuggestions(helpers: Helper[]) {
  const cities = helpers.flatMap(h => placesOf(h)).filter(p => p.kind === 'city').map(p => p.label);
  return [...new Set([...cities, ...Object.values(stateNames)])].sort();
}

/*
  For the Receipt's "Help near you" box (src/scripts/local.js), which matches typed places against a list of
  { place, state, names, zips, resources: [{ name, url, phone, topics, note, page }] }.
*/
export function forLocalHelp(helpers: Helper[]) {
  const resource = (h: Helper) => ({ name: h.data.name, url: h.data.url, phone: h.data.phone, topics: h.data.categories, note: h.data.what, page: `/helpers/${h.id}/` });
  const anywhere = helpers.filter(h => placesOf(h).some(p => p.kind === 'everywhere' || p.kind === 'online')).map(resource);
  const places = new Map<string, { place: string; state: string; names: string[]; zips: string[]; resources: ReturnType<typeof resource>[] }>();
  for (const h of helpers) {
    for (const p of placesOf(h)) {
      if (p.kind !== 'state' && p.kind !== 'city') continue;
      if (!places.has(p.key)) {
        const extra = placeInfo(p.key);
        places.set(p.key, { place: p.kind === 'state' ? stateNames[p.state] : p.city, state: p.state, names: extra.names ?? [], zips: extra.zips ?? [], resources: [] });
      }
      places.get(p.key)!.resources.push(resource(h));
    }
  }
  return { anywhere, places: [...places.values()] };
}

export const categoryLabels = (ids: string[]) => ids.map(id => category[id]?.label ?? id);

/*
  The duplicate check. It runs on every build, so a batch of new listings with a repeat in it can't go live.
  Two listings count as the same helper if they have the same name or the same web page.
  If they really are different (two programs on one website, say), add  not_a_duplicate_of: [other-file-name]
  to either file. If they're the same, merge them: keep one, delete the other, and add a line to
  src/data/helpers-moved.yaml (the dashboard's Merge button does all of that for you).
*/
export const moved = (parse(movedRaw) ?? {}) as Record<string, string>;
const sameName = (s: string) => s.toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
export function samePage(u?: string) {
  if (!u) return '';
  try {
    const url = new URL(u);
    return (url.host.replace(/^www\./, '') + url.pathname.replace(/\/+$/, '')).toLowerCase();
  } catch { return ''; }
}

async function checkDuplicates() {
  const all = await getCollection('helpers');
  const ids = new Set(all.map(h => h.id));
  const problems: string[] = [];
  const seen = new Map<string, Helper>();
  for (const h of all) {
    const keys = [['name', sameName(h.data.name)], ['website', samePage(h.data.url)]].filter(([, k]) => k);
    for (const [what, key] of keys) {
      const other = seen.get(`${what}:${key}`);
      const excused = other && (h.data.not_a_duplicate_of.includes(other.id) || other.data.not_a_duplicate_of.includes(h.id));
      if (other && !excused) {
        problems.push(`${other.id}.yaml and ${h.id}.yaml have the same ${what} (${what === 'name' ? h.data.name : h.data.url}).`);
      }
      seen.set(`${what}:${key}`, h);
    }
  }
  for (const [from, into] of Object.entries(moved)) {
    if (ids.has(from)) problems.push(`helpers-moved.yaml sends ${from} to ${into}, but ${from}.yaml still exists. Delete it, or take its line out.`);
    if (!ids.has(into) && !moved[into]) problems.push(`helpers-moved.yaml sends ${from} to ${into}, but there's no ${into}.yaml.`);
  }
  // a city the ZIP table doesn't know (a typo, a neighbourhood, a region) still works by name, just not by ZIP
  if (zipTableReady) {
    const lost = new Map<string, string[]>();
    for (const h of all) for (const p of h.data.places.map(x => parsePlace(x)!)) {
      if (p.kind === 'city' && !placeInfo(p.key).zips?.length) lost.set(p.key, [...(lost.get(p.key) ?? []), h.id]);
    }
    for (const [place, ids] of lost) {
      console.warn(`The Helpers: nobody can find "${place}" by ZIP (${ids.join(', ')}). Check the spelling, or add its ZIPs under places: in src/data/helpers.yaml.`);
    }
  }
  if (problems.length) {
    throw new Error([
      'The Helpers: some listings need a look before the site can build.',
      ...problems.map(p => `  - ${p}`),
      'Same helper? Keep one, and merge the other into it (dashboard Merge button, or README: "Merge two helpers").',
      'Different helpers? Add  not_a_duplicate_of: [other-file-name]  to one of the files.',
    ].join('\n'));
  }
}
