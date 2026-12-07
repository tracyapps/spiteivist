import { getCollection } from 'astro:content';

/* Zines, newest first. Drafts show while you run `npm run dev`, never on the live site. */
export async function getZines() {
  const all = await getCollection('zines', z => import.meta.env.DEV || !z.data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
