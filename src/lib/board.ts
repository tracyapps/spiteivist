/*
  The board on /not-a-game/: turns map data into the shapes you see, and works out where each piece stands.
  Nothing to edit here. The pieces' places are in src/content/not-a-game/<place>.yaml (`at` and `stands`).
  Colours are in src/styles/not-a-game.scss.
  The map is Natural Earth's (public domain), drawn with Equal Earth, which shows countries at their true sizes.
  (The usual web map blows up Europe and the US, and shrinks Africa.)
*/
import { getCollection, type CollectionEntry } from 'astro:content';
import { geoEqualEarth, geoPath, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';
import atlas from 'world-atlas/countries-110m.json';

export type Place = CollectionEntry<'not-a-game'>;

export const W = 1200, H = 640;
/* the corners of the board: everywhere from Alaska's edge to India, cut off below South Africa */
const projection = geoEqualEarth().rotate([22, 0]).fitExtent([[10, 10], [W - 10, H - 10]], {
  type: 'MultiPoint', coordinates: [[-124, 12], [80, 12], [-22, 61], [-22, -37]],
} as any).clipExtent([[0, 0], [W, H]]);
const path = geoPath(projection).digits(1);

/* which colour group a country is in, like the continents on any board game */
const region = ([lon, lat]: [number, number]) =>
  lon < -30 ? (lat > 13.5 ? 'north' : 'south')
  : lat < 20 && lon < 52 && !(lon > 42.8 && lat > 12.5) || (lon < 34 && lat < 32.4) || (lon < 12 && lat < 36) ? 'africa'
  : lon < 40 && lat > 35.5 || lon > 40 && lat > 50 ? 'europe'
  : 'asia';

const shapes = (feature(atlas as any, (atlas as any).objects.countries) as any).features
  .map((f: any) => ({ name: f.properties.name as string, region: region(geoCentroid(f)), d: path(f) }))
  .filter((c: any) => c.d);
const names = new Set(shapes.map((c: any) => c.name));

export const DID = {
  bombed: 'Bombed. The US admits it.',
  sea: 'Boats blown up at sea.',
  denied: 'Bombed, by reports. The US won’t own it.',
  armed: 'Bombed by someone else, with our bombs.',
} as const;

/* every place, first strike first; drafts only show while you run npm run dev */
export async function places() {
  const all = await getCollection('not-a-game', p => import.meta.env.DEV || !p.data.draft);
  return all.sort((a, b) => a.data.since.getTime() - b.data.since.getTime() || a.data.name.localeCompare(b.data.name));
}

export function board(list: Place[]) {
  const scorched = new Map<string, string>();
  for (const p of list) for (const c of p.data.scorch) {
    // tiny places (Lebanon's fine, Bahrain isn't) can be missing from the map
    if (!names.has(c)) throw new Error(`src/content/not-a-game/${p.id}.yaml: there's no country called "${c}" on the board's map. Check the spelling, or leave it out of scorch.`);
    scorched.set(c, p.data.did);
  }
  return {
    lands: shapes.map((c: any) => ({ ...c, did: scorched.get(c.name) })) as { name: string; region: string; d: string; did?: string }[],
    pieces: list.map(p => {
      const [x, y] = projection(p.data.at)!, [px, py] = projection(p.data.stands)!;
      return { place: p, x, y, px, py, left: `${(px / W * 100).toFixed(2)}%`, top: `${(py / H * 100).toFixed(2)}%` };
    }),
  };
}

/* the art for a piece: piece('jet') -> src/icons/not-a-game/jet.svg */
const art = import.meta.glob('/src/icons/not-a-game/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export const piece = (name: string) => art[`/src/icons/not-a-game/${name}.svg`].replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
