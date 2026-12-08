/*
  The Helpers: shared bits for the directory pages, the content rules and the Receipt's "Help near you" box.
  The lists (categories, tags, places…) live in src/data/helpers.yaml. Nothing to edit here.
*/
import { parse } from 'yaml';
import raw from '../data/helpers.yaml?raw';
import placeZips from '../data/places.json';
import states from '../data/states.json';

type Item = { id: string; label: string; note?: string; icon?: string };
export type PlaceInfo = { names?: string[]; zips?: string[] };
export const settings = parse(raw) as {
  badgeDays: number;
  categories: Item[]; tags: Item[]; access: Item[]; cost: Item[]; marks: Item[];
  places: Record<string, PlaceInfo>;
};

export const stateNames = states as Record<string, string>;

/*
  ZIP search needs a prefix list for every place a listing names: a state code, a city, a county.
  The hand-written lists in helpers.yaml carry the nicknames and notes ("MKE", "Milwaukee County");
  src/data/places.json carries the ZIP prefixes, generated from the public US ZIP dataset. Keeping them
  apart means helpers.yaml stays something you can read and edit, and the ZIP table stays something you
  never have to.
*/
const places: Record<string, PlaceInfo> = { ...settings.places };
for (const [key, list] of Object.entries(placeZips as Record<string, string[]>)) {
  places[key] = { ...(places[key] ?? {}), zips: list };
}
settings.places = places;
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
