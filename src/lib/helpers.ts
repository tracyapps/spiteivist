/*
  The Helpers: shared bits for the directory pages, the content rules and the Receipt's "Help near you" box.
  The lists (categories, tags, places…) live in src/data/helpers.yaml. Nothing to edit here.
*/
import { parse } from 'yaml';
import raw from '../data/helpers.yaml?raw';
import zipTable from '../data/us-zips.json';
import states from '../data/states.json';

type Item = { id: string; label: string; note?: string; icon?: string; who?: string };
export type PlaceInfo = { names?: string[]; zips?: string[] };
export const settings = parse(raw) as {
  badgeDays: number;
  categories: Item[]; tags: Item[]; access: Item[]; cost: Item[]; marks: Item[];
  places: Record<string, PlaceInfo>;
};

export const stateNames = states as Record<string, string>;

/*
  ZIP search: which ZIP codes count as each place a listing names.
  src/data/us-zips.json is the whole country's ZIP table (made by `npm run zips`, never hand-edited), so any
  state, city or county a listing names ("Detroit, MI", "Vernon County, WI") is findable by ZIP with no extra step.
  The hand-written `places:` in helpers.yaml add to it: nicknames ("MKE"), and ZIPs for regions the table
  can't know about ("Silicon Valley, CA").
*/
type ZipState = { prefixes: string; cities: Record<string, string>; counties: Record<string, string> };
const zipStates = (zipTable as { states: Record<string, ZipState> }).states;
// the older hand-made table, used only until us-zips.json has been filled in for the first time
const oldTable = Object.values(import.meta.glob('../data/places.json', { eager: true, import: 'default' }))[0] as Record<string, string[]> | undefined;
// the same tidying scripts/zips.mjs does, so "St. Paul" and "Saint Paul" (or "Kitsap County" and "Kitsap") match
const placeKey = (s: string) => s.toLowerCase()
  .replace(/\s(city and borough|census area|municipality|county|parish|borough)$/, '')
  .replace(/^st\.?\s/, 'saint ').replace(/^ft\.?\s/, 'fort ').replace(/^mt\.?\s/, 'mount ')
  .replace(/[^a-z0-9]+/g, ' ').trim();

function tableZips(key: string): string[] {
  const m = key.match(/^(.+),\s*([A-Z]{2})$/);
  const st = m ? m[2] : key;
  const table = zipStates[st];
  if (!table) return oldTable?.[key] ?? [];
  if (!m) return table.prefixes.split(' ').filter(Boolean);
  const name = m[1].trim();
  const isCounty = /\s(county|parish|borough|census area)$/i.test(name);
  const found = (isCounty ? table.counties : table.cities)[placeKey(name)] ?? (isCounty ? undefined : table.counties[placeKey(name)]);
  return found ? found.split(' ') : [];
}

const handPlaces = settings.places ?? {};
const placeCache = new Map<string, PlaceInfo>();
/* everything we know about a place: its nicknames and its ZIPs */
export function placeInfo(key: string): PlaceInfo {
  if (!placeCache.has(key)) {
    const hand = handPlaces[key] ?? {};
    const zips = [...new Set([...(hand.zips ?? []), ...tableZips(key)])];
    placeCache.set(key, { names: hand.names ?? [], zips });
  }
  return placeCache.get(key)!;
}
export const zipTableReady = Object.keys(zipStates).length > 0;
const ids = (list: Item[]) => list.map(i => i.id) as [string, ...string[]];
export const categoryIds = ids(settings.categories);
export const tagIds = ids(settings.tags);
export const accessIds = ids(settings.access);
export const costIds = ids(settings.cost);
export const markIds = ids(settings.marks);

/* id -> label, for showing words instead of ids */
const lookup = (list: Item[]) => Object.fromEntries(list.map(i => [i.id, i]));
export const category = lookup(settings.categories);
export const tag = lookup(settings.tags);
export const access = lookup(settings.access);
export const cost = lookup(settings.cost);
export const mark = lookup(settings.marks);

/*
  A listing's `places:` are written the way people say them:
    everywhere      anywhere in the US
    online          online or by phone, from anywhere
    WI              a whole state
    Milwaukee, WI   a city, county or neighbourhood, with its state
*/
export type Place =
  | { kind: 'everywhere'; key: 'everywhere'; label: string }
  | { kind: 'online'; key: 'online'; label: string }
  | { kind: 'state'; key: string; state: string; label: string }
  | { kind: 'city'; key: string; state: string; city: string; label: string };

export const PLACE_HELP = 'Write a place as "everywhere", "online", a state code like "WI", or "City, ST" like "Milwaukee, WI"';

export function parsePlace(text: string): Place | null {
  const t = text.trim();
  if (t === 'everywhere') return { kind: 'everywhere', key: 'everywhere', label: 'Anywhere in the US' };
  if (t === 'online') return { kind: 'online', key: 'online', label: 'Online or by phone' };
  if (stateNames[t]) return { kind: 'state', key: t, state: t, label: stateNames[t] };
  const m = t.match(/^(.+),\s*([A-Z]{2})$/);
  if (m && stateNames[m[2]]) return { kind: 'city', key: `${m[1].trim()}, ${m[2]}`, state: m[2], city: m[1].trim(), label: `${m[1].trim()}, ${m[2]}` };
  return null;
}

/* New and Updated badges. Dates are checked when the site builds; the nightly rebuild takes old badges off. */
const DAY = 24 * 60 * 60 * 1000;
const recent = (d?: Date) => !!d && Date.now() - d.getTime() < settings.badgeDays * DAY;
export function badge(data: { added: Date; updated?: Date }): 'new' | 'updated' | null {
  if (recent(data.added)) return 'new';
  if (recent(data.updated)) return 'updated';
  return null;
}

/* "Dec 2026": how dates read on a listing */
export const monthYear = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/* the website's address without the https:// and trailing slash, so no link is a mystery */
export const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');

/* Tag icons: src/icons/helpers/<name>.svg, always decorative (the label is right next to them) */
const icons = import.meta.glob('/src/icons/helpers/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export function helperIcon(name: string) {
  const svg = icons[`/src/icons/helpers/${name}.svg`];
  if (!svg) throw new Error(`No icon called "${name}". Add src/icons/helpers/${name}.svg`);
  return svg.replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
}
