/*
  The site's content rules.
  Each collection is a folder in src/content/. Astro checks every file against these rules
  when it builds, so a missing or misspelled field stops the build with a clear message
  instead of quietly breaking a page.
*/
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { networkEpisodes } from './lib/network-feeds';
import { categoryIds, tagIds, accessIds, costIds, markIds, parsePlace, PLACE_HELP } from './lib/helpers';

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
    artPages: z.array(z.object({
      id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      label: z.string().min(1),
      description: z.string().optional(),
      decorativeText: z.boolean().default(false),
    })).default([]).refine(
      pages => new Set(pages.map(page => page.id)).size === pages.length,
      'Give every zine art page a unique id.',
    ),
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
/* Topics tie receipts to The Helpers: a receipt about rent shows helpers listed under "housing" for wherever you type in.
   A topic is any category id from src/data/helpers.yaml. */
const topic = z.enum(categoryIds);

const receipts = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/receipts' }),
  schema: z.object({
    title: z.string(),                 // short name on the price tag, like "Insulin"
    what: z.string().optional(),       // for the headline "What should ___ actually cost?" (defaults to the title)
    item: z.string(),                  // exactly what's on the receipt
    tag: z.string(),                   // one line on the price tag
    colour: hex.default('#ffb627'),
    // which shelf of price tags it hangs on: your body, your home, your people, or junk fees
    shelf: z.enum(['body', 'home', 'people', 'fees']),
    order: z.number().default(100),
    topics: z.array(topic).default([]), // leave out for no "help near you" box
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

/* The Helpers (/helpers/): one .yaml file per group or program, in src/content/helpers/.
   The file name becomes the address: power-to-the-people-mke.yaml -> /helpers/power-to-the-people-mke/
   The lists it picks from (categories, tags, access, cost, marks) live in src/data/helpers.yaml.
   Search on the page happens in the visitor's browser. Nothing they type is stored or sent. */
const helpers = defineCollection({
  loader: glob({ pattern: '[!_]*.{yaml,yml}', base: './src/content/helpers' }), // files starting with _ (the template) are skipped
  schema: z.object({
    name: z.string(),
    url: z.url().optional(),                      // their website
    phone: z.string().optional(),                 // as people should dial it, like "211" or "(414) 555-0100"
    text: z.string().optional(),                  // a number people can text, if it's different
    what: z.string(),                             // what they do, in plain words. 1 to 3 sentences.
    categories: z.array(z.enum(categoryIds)).min(1),
    places: z.array(z.string().refine(p => parsePlace(p) !== null, { message: PLACE_HELP })).min(1),
    tags: z.array(z.enum(tagIds)).default([]),    // only tags you've checked: each one is a promise
    access: z.array(z.enum(accessIds)).default([]),
    cost: z.enum(costIds).optional(),
    languages: z.array(z.string()).default([]),   // besides English, like [Spanish, Hmong]
    hours: z.string().optional(),
    address: z.string().optional(),               // ONLY if it's safe to publish. Never for shelters or safe houses.
    added: z.coerce.date(),                       // when it went on the list (New badge)
    updated: z.coerce.date().optional(),          // set this when something worth a badge changed (Updated badge)
    checked: z.coerce.date(),                     // when someone last made sure it's still true
    marks: z.array(z.object({                     // public notices. Every one needs a source.
      kind: z.enum(markIds),
      text: z.string(),
      source: z.url(),
      date: z.coerce.date(),
    })).default([]),
    hidden: z.boolean().default(false),           // true: off the site, but kept in the repo
  }).refine(d => d.url || d.phone || d.text, { message: 'Give a listing at least one way to reach them: url, phone or text' })
    .refine(d => !(d.access.includes('sober') && d.tags.includes('no-abstinence')), {
      message: 'A listing cannot both require sobriety (access: sober) and promise no sobriety test (tag: no-abstinence). Pick the true one.',
    }),
});

/* Issues for Magnetivism (/issues/ and /magnetivism/): one .yaml file per issue, in src/content/issues/.
   The file name becomes the address: snap-cuts.yaml -> /issues/snap-cuts/ and /magnetivism/?issue=snap-cuts
   Like The Receipt, every fact and every magnet that states a fact needs a `source` (the id of one of the file's sources).
   Copy sample.yaml to start one. Files starting with _ are skipped. */
const sourcedLine = z.object({
  text: z.string(),
  source: z.string().optional(), // id of a source below. Leave out only for opinions and demands.
});
const contextCard = z.object({
  kind: z.enum(['tiktok', 'youtube', 'instagram', 'article', 'podcast', 'other']),
  title: z.string(),
  by: z.string(),                        // who made it
  url: z.url(),
  says: z.string(),                      // what it says, in a sentence or two. This is the version for people who can't watch.
  length: z.string().optional(),         // like "3 min" or "12 min read"
  captions: z.boolean().optional(),      // videos: true if it has captions you checked
  warning: z.string().optional(),        // content warning, like "police violence"
  archive: z.url().optional(),           // a saved copy (web.archive.org), because posts vanish
});
const issues = defineCollection({
  loader: glob({ pattern: '[!_]*.{yaml,yml}', base: './src/content/issues' }),
  schema: z.object({
    title: z.string(),                   // the headline
    short: z.string(),                   // a few words for the phone script: "I'm calling about ___."
    summary: z.string(),                 // what's happening, in plain words. 1 to 3 sentences.
    level: z.enum(['congress']).default('congress'), // who can do something about it. State and local come later.
    bill: z.object({
      number: z.string(),                // like "H.R. 1234"
      name: z.string().optional(),
      status: z.string(),                // like "Passed the House. Senate vote expected in January."
      url: z.url(),                      // its page on congress.gov
    }).optional(),
    deadline: z.coerce.date().optional(),// "Act by" date. After it, the issue hides itself at the next rebuild (the file stays)
    urgent: z.boolean().default(false),  // true: a TIME SENSITIVE stamp, whatever the deadline. It also shows by itself in the last 7 days before a deadline.
    urgentNote: z.string().optional(),   // why it's urgent, in one sentence
    checked: z.coerce.date(),            // when someone last made sure it's still true
    order: z.number().default(100),
    facts: z.array(sourcedLine).min(1),  // what's happening, one fact per line
    magnets: z.object({
      issue: z.array(sourcedLine).min(1),// for The issue tray. The first one goes on the starter letter.
      ask: z.array(z.string()).min(1),   // for The ask tray. The first one goes on the starter letter.
      story: z.array(z.string()).default([]), // extra My story magnets, if this issue needs them
    }),
    context: z.array(contextCard).default([]), // videos and articles that explain it
    sources: z.array(z.object({
      id: z.string(),
      title: z.string(),
      publisher: z.string(),
      date: z.string(),                  // as written, like "2026" or "December 2026"
      url: z.url(),
    })).min(1),
    draft: z.boolean().default(false),   // true: only shows on your own computer (npm run dev)
  }).superRefine((r, ctx) => {
    const ids = new Set(r.sources.map(s => s.id));
    for (const line of [...r.facts, ...r.magnets.issue]) {
      if (line.source && !ids.has(line.source)) ctx.addIssue({ code: 'custom', message: `No source with id "${line.source}". Add it under sources, or fix the spelling.` });
    }
  }),
});

/* Not a Game (/not-a-game/): one .yaml file per place the US has bombed, armed or messed with, in src/content/not-a-game/.
   The file name becomes the address: cuba.yaml -> /not-a-game/cuba/
   Every fact needs a `source` (the id of one of the file's sources). Copy _template.yaml to start one. */
const gameLine = z.object({ text: z.string(), source: z.string() });
const spot = z.tuple([z.number(), z.number()]); // [longitude, latitude], the order most map sites call "lng, lat"
const notAGame = defineCollection({
  loader: glob({ pattern: '[!_]*.{yaml,yml}', base: './src/content/not-a-game' }),
  schema: z.object({
    name: z.string(),                    // the place
    did: z.enum(['bombed', 'denied', 'sea', 'armed']), // bombed: the US admits it. denied: reported, but the US won't own it. sea: boats. armed: somebody else dropped our bombs.
    piece: z.enum(['jet', 'drone', 'ship', 'crate']),  // which game piece (src/icons/not-a-game/)
    since: z.coerce.date(),              // the first strike this year. Sorts the list.
    when: z.string(),                    // the same thing in words, like "Since February 28"
    at: spot,                            // what the piece points at
    stands: spot,                        // where the piece stands on the board, so neighbours don't pile up
    scorch: z.array(z.string()).default([]), // countries to burn on the board: their names on the map, like "Iraq"
    line: z.string(),                    // the whole thing in a sentence or two
    toll: gameLine,                      // who got killed or hurt, with who's counting
    said: gameLine,                      // what the government says it was for
    facts: z.array(gameLine).min(1),     // what we know
    people: z.array(gameLine).min(1),    // who was under the piece
    voices: z.array(z.object({ quote: z.string(), who: z.string(), source: z.string() })).default([]),
    paid: z.array(gameLine).default([]), // who makes money
    history: z.array(z.object({ year: z.string(), text: z.string(), source: z.string() })).default([]), // earlier moves. The history line will read these too.
    context: z.array(contextCard).default([]),
    story: z.string().optional(),        // a story in The Issue (its file name) to magnetize
    checked: z.coerce.date(),
    sources: z.array(z.object({ id: z.string(), title: z.string(), publisher: z.string(), date: z.string(), url: z.url() })).min(1),
    draft: z.boolean().default(false),
  }).superRefine((r, ctx) => {
    const ids = new Set(r.sources.map(s => s.id));
    for (const line of [r.toll, r.said, ...r.facts, ...r.people, ...r.voices, ...r.paid, ...r.history]) {
      if (!ids.has(line.source)) ctx.addIssue({ code: 'custom', message: `No source with id "${line.source}". Add it under sources, or fix the spelling.` });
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

export const collections = { episodes, tools, beds, network, networkFeed, zines, pages, receipts, helpers, issues, 'not-a-game': notAGame };
