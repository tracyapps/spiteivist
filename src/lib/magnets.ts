/*
  Magnetivism: shared bits for /magnetivism/ and the issue pages (/issues/).
  The magnets live in src/data/magnets.yaml; issues live in src/content/issues/. Nothing to edit here.
*/
import { getCollection, type CollectionEntry } from 'astro:content';
import { parse } from 'yaml';
import raw from '../data/magnets.yaml?raw';

export type Tray = { id: string; label: string; hint: string; own_line?: boolean; magnets: string[] };
export const settings = parse(raw) as {
  blankLabels: Record<string, string>;
  trays: Tray[];
  starter: string[];
  script: { open: string; topic: string; callClose: string; voicemailClose: string };
};

/* the starter picks, as [tray id, magnet number counting from 0] */
export const starter = settings.starter.map(s => {
  const [tray, n] = s.trim().split(/\s+/);
  const t = settings.trays.find(x => x.id === tray);
  if (!t || !t.magnets[Number(n) - 1]) throw new Error(`magnets.yaml starter: there's no magnet "${s}". Use a tray id and a number, like "hello 1".`);
  return [tray, Number(n) - 1] as const;
});

/* issues that are live today: drafts only show while you run npm run dev; past their deadline they hide */
export async function liveIssues() {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const all = await getCollection('issues', i => (import.meta.env.DEV || !i.data.draft) && (!i.data.deadline || i.data.deadline >= today));
  return all.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/* just what the fridge needs from an issue (sent to the browser as JSON inside the page) */
export const forFridge = (i: CollectionEntry<'issues'>) => ({
  id: i.id,
  title: i.data.title,
  short: i.data.short,
  bill: i.data.bill?.number,
  issue: i.data.magnets.issue.map(m => m.text),
  ask: i.data.magnets.ask,
  story: i.data.magnets.story,
});

/* "{city}" -> "city": the blanks in a magnet, for no-JavaScript lists */
export const blanksIn = (text: string) => [...text.matchAll(/\{([a-z-]+)\}/g)].map(m => m[1]);

/* a date the way people say it: "January 31" (with the year when it isn't this year) */
export const sayDate = (d: Date) => d.toLocaleDateString('en-US', {
  month: 'long', day: 'numeric', timeZone: 'UTC',
  ...(d.getUTCFullYear() !== new Date().getUTCFullYear() ? { year: 'numeric' } : {}),
});

/* TIME SENSITIVE: when the file says `urgent: true`, or its deadline is 7 days away or less (checked at each rebuild) */
export const isUrgent = (i: CollectionEntry<'issues'>) => {
  if (i.data.urgent) return true;
  if (!i.data.deadline) return false;
  const days = (i.data.deadline.getTime() - Date.now()) / 86400000;
  return days <= 7;
};

/* today's date, newspaper style: "Thursday, December 10, 2026" (in Chicago, where the paper is put together) */
export const edition = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' });
