/*
  Pulls the latest episodes from each network show's RSS feed when the site builds.
  A show opts in by adding `feed: https://...` to its file in src/content/network/.
  If a feed is down or broken, the build carries on without it and logs a warning.
  A nightly rebuild (.github/workflows/nightly-rebuild.yml) keeps these fresh.
*/
import type { Loader } from 'astro/loaders';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { XMLParser } from 'fast-xml-parser';

const DIR = './src/content/network';
const PER_SHOW = 3;

const text = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'object') return text((v as Record<string, unknown>)['#text'] ?? '');
  return String(v).trim();
};
const strip = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function networkEpisodes(): Loader {
  return {
    name: 'network-feeds',
    load: async ({ store, logger, parseData }) => {
      store.clear();
      const files = (await readdir(DIR)).filter(f => /\.ya?ml$/.test(f));
      const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' });

      for (const file of files) {
        const show = parseYaml(await readFile(join(DIR, file), 'utf8'));
        if (!show?.feed) continue;
        const station = file.replace(/\.ya?ml$/, '');
        try {
          const res = await fetch(show.feed, { signal: AbortSignal.timeout(10000), headers: { 'user-agent': 'spiteivist-site-build' } });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const channel = xml.parse(await res.text())?.rss?.channel;
          const items = [channel?.item ?? []].flat().slice(0, PER_SHOW);
          for (const [k, item] of items.entries()) {
            const id = `${station}-${k}`;
            const data = await parseData({
              id,
              data: {
                station,
                show: show.name,
                title: text(item.title),
                link: text(item.link) || item.enclosure?.url || show.url || show.feed,
                date: text(item.pubDate) ? new Date(text(item.pubDate)).toISOString() : undefined,
                summary: strip(text(item['itunes:summary'] ?? item.description)).slice(0, 280),
              },
            });
            store.set({ id, data });
          }
          logger.info(`${show.name}: ${items.length} episodes`);
        } catch (err) {
          logger.warn(`Skipped the feed for ${show.name} (${show.feed}): ${(err as Error).message}`);
        }
      }
    },
  };
}
