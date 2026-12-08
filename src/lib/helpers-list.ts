/*
  The Helpers, sorted for showing: by place (anywhere, online, then each state), and in the shape
  the Receipt's "Help near you" box expects. Nothing to edit here; listings live in src/content/helpers/.
*/
import { getCollection, type CollectionEntry } from 'astro:content';
import { settings, parsePlace, stateNames, category, type Place } from './helpers';

export type Helper = CollectionEntry<'helpers'>;

/* every listing that isn't hidden, A to Z */
export async function getHelpers() {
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
      const extra = cities.map(c => settings.places[c.key] ?? {});
      get(st, stateNames[st], st).entries.push({
        helper, where,
        scope: statewide ? 'state' : 'city',
        cities: cities.map(c => c.label),
        names: [...cities.map(c => clean(c.city)), ...extra.flatMap(x => (x.names ?? []).map(clean))],
        zips: [...(statewide ? settings.places[st]?.zips ?? [] : []), ...extra.flatMap(x => x.zips ?? [])],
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
        const extra = settings.places[p.key] ?? {};
        places.set(p.key, { place: p.kind === 'state' ? stateNames[p.state] : p.city, state: p.state, names: extra.names ?? [], zips: extra.zips ?? [], resources: [] });
      }
      places.get(p.key)!.resources.push(resource(h));
    }
  }
  return { anywhere, places: [...places.values()] };
}

export const categoryLabels = (ids: string[]) => ids.map(id => category[id]?.label ?? id);
