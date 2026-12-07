import { getCollection, type CollectionEntry } from 'astro:content';

/* Published episodes, newest number first. Drafts show while you run `npm run dev`, never on the live site. */
export async function getEpisodes() {
  const all = await getCollection('episodes', e => import.meta.env.DEV || !e.data.draft);
  return all.sort((a, b) => a.data.number - b.data.number);
}

export const toSeconds = (d: string) => d.split(':').reduce((a, v) => a * 60 + Number(v), 0);
export const pad = (n: number) => String(n).padStart(2, '0');
export type Episode = CollectionEntry<'episodes'>;
