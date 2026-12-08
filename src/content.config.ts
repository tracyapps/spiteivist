/*
  The site's content rules.
  Each collection is a folder in src/content/. Astro checks every file against these rules
  when it builds, so a missing or misspelled field stops the build with a clear message
  instead of quietly breaking a page.
*/
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { networkEpisodes } from './lib/network-feeds';

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex colour, like "#ff86cc"');
const link = z.object({
  name: z.string(),
  url: z.url().optional(),
  note: z.string().optional(),
});

/* Podcast episodes: one folder each, with index.mdx inside.
   The folder name becomes the address: src/content/episodes/holy-rage/ -> /podcast/holy-rage/ */
const episodes = defineCollection({
  loader: glob({ pattern: '*/index.{md,mdx}', base: './src/content/episodes' }),
  schema: z.object({
    number: z.number().int().positive(),
    title: z.string(),
    date: z.coerce.date(),
    duration: z.string().regex(/^(\d+:)?\d{1,2}:\d{2}$/, 'Write the length like "52:10" or "1:04:05"'),
    summary: z.string(),
    colour: hex.default('#ff86cc'),
    guests: z.array(z.string()).default([]),
    // the audio file. Leave it out until the episode has real audio; it stays out of the RSS feed until then.
    audio: z.object({
      url: z.url(),
      bytes: z.number().int().positive(),
      type: z.string().default('audio/mpeg'),
    }).optional(),
    chapters: z.array(z.object({ t: z.string(), title: z.string() })).default([]),
    links: z.array(link).default([]),
    explicit: z.boolean().default(true),
    draft: z.boolean().default(false),
  }),
});

/* Seed packets on the toolkit page. One .md file per tool, plus an optional .svg with the same name for its art. */
const tools = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/tools' }),
  schema: z.object({
    name: z.string(),
    tagline: z.string(),
    url: z.url(),
    linkText: z.string(),
    colour: hex,
    order: z.number().default(100),
    facts: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  }),
});

/* Resource beds on the toolkit page. One .yaml file per bed. */
const beds = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/beds' }),
  schema: z.object({
    name: z.string(),
    blurb: z.string(),
    colour: hex,
    order: z.number().default(100),
    items: z.array(link),
  }),
});

/* Stations on the Spiteivist Network dial. One .yaml file per show (or open seat). */
const network = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/network' }),
  schema: z.object({
    frequency: z.number().min(88).max(108),
    name: z.string(),
    hosts: z.string().optional(),
    status: z.enum(['on-air', 'coming-soon', 'open-seat']),
    colour: hex.default('#efe7da'),
    blurb: z.string(),
    home: z.boolean().default(false), // true for the show hosted on this site
    url: z.url().optional(),
    feed: z.url().optional(), // RSS feed: its latest episodes show up on the network page
  }),
});

/* Latest episodes from network shows' RSS feeds, fetched at build time. Nothing to edit here. */
const networkFeed = defineCollection({
  loader: networkEpisodes(),
  schema: z.object({
    station: z.string(),
    show: z.string(),
    title: z.string(),
    link: z.string(),
    date: z.string().optional(),
    summary: z.string().default(''),
  }),
});

/* Zines: one folder each, with index.mdx inside and the zine's images next to it. */
const zines = defineCollection({
  loader: glob({ pattern: '*/index.{md,mdx}', base: './src/content/zines' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    issue: z.string().optional(),
    date: z.coerce.date(),
    contributors: z.array(z.string()).default([]),
    summary: z.string(),
    colour: hex.default('#ff86cc'),
    cover: image().optional(),
    draft: z.boolean().default(false),
  }),
});

/* The Receipt (/toolkit/receipt/): one .yaml file per thing, in src/content/receipts/.
   The file name becomes the address: insulin.yaml -> /toolkit/receipt/insulin/
   Every number needs a source. A line's `source` is the `id` of one of the file's sources;
   the build stops if it points at a source that isn't there. */
const receiptLine = z.object({
  label: z.string(),
  value: z.string(),
  source: z.string().optional(), // id of a source below
  math: z.string().optional(),   // for worked-out numbers: show the sum, like "$34.73 × 40 ÷ $7.25"
});
const receipts = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/receipts' }),
  schema: z.object({
    title: z.string(),                 // short name on the price tag, like "Insulin"
    item: z.string(),                  // exactly what's on the receipt
    tag: z.string(),                   // one line on the price tag
    colour: hex.default('#ffb627'),
    order: z.number().default(100),
    checked: z.coerce.date(),          // when the figures were last checked
    lines: z.array(receiptLine).min(1),   // the breakdown
    charged: z.array(receiptLine).min(1), // what people actually get charged (the big lines)
    should: receiptLine.extend({ note: z.string() }), // what it should cost
    quote: z.object({ text: z.string(), who: z.string(), source: z.string().optional() }).optional(),
    action: z.object({ text: z.string(), name: z.string(), url: z.url() }),
    sources: z.array(z.object({
      id: z.string(),
      title: z.string(),
      publisher: z.string(),
      date: z.string(),                // as written, like "2024" or "March 2026"
      url: z.url(),
    })).min(1),
  }).superRefine((r, ctx) => {
    const ids = new Set(r.sources.map(s => s.id));
    const used = [...r.lines, ...r.charged, r.should].map(l => l.source);
    if (r.quote?.source) used.push(r.quote.source);
    for (const id of used) {
      if (id && !ids.has(id)) ctx.addIssue({ code: 'custom', message: `No source with id "${id}". Add it under sources, or fix the spelling.` });
    }
  }),
});

/* Plain pages, like About. The file name becomes the address: about.mdx -> /about/ */
const pages = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    colour: hex.default('#b9a3ff'),
  }),
});

export const collections = { episodes, tools, beds, network, networkFeed, zines, pages, receipts };
