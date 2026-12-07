/*
  /podcast/feed.xml : the podcast's RSS feed, for Apple Podcasts, Spotify and every podcast app.
  Built from src/content/episodes/. An episode only appears here once it has `audio:` in its front matter.
  Show details (title, author, category, cover) live in src/data/site.json under "podcast".
*/
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getEpisodes, toSeconds } from '../../lib/episodes';
import site from '../../data/site.json';

const x = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]!));

export async function GET(context: APIContext) {
  const p = site.podcast;
  const origin = String(context.site ?? site.url).replace(/\/$/, '');
  const eps = (await getEpisodes()).filter(e => e.data.audio && !e.data.draft).reverse();

  return rss({
    title: p.title,
    description: p.description,
    site: origin,
    trailingSlash: true,
    xmlns: { itunes: 'http://www.itunes.com/dtds/podcast-1.0.dtd', podcast: 'https://podcastindex.org/namespace/1.0' },
    customData: [
      `<language>${p.language}</language>`,
      `<itunes:author>${x(p.author)}</itunes:author>`,
      `<itunes:image href="${origin}${p.cover}"/>`,
      `<itunes:category text="${x(p.category)}"/>`,
      `<itunes:explicit>${p.explicit}</itunes:explicit>`,
      `<itunes:type>episodic</itunes:type>`,
    ].join(''),
    items: eps.map(ep => ({
      title: ep.data.title,
      description: ep.data.summary,
      pubDate: ep.data.date,
      link: `/podcast/${ep.id}/`,
      enclosure: { url: ep.data.audio!.url, length: ep.data.audio!.bytes, type: ep.data.audio!.type },
      customData: [
        `<itunes:episode>${ep.data.number}</itunes:episode>`,
        `<itunes:duration>${toSeconds(ep.data.duration)}</itunes:duration>`,
        `<itunes:explicit>${ep.data.explicit}</itunes:explicit>`,
      ].join(''),
    })),
  });
}
