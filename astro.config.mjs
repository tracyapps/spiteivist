// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import zineAssets from './src/integrations/zine-assets.mjs';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

// Helpers that were merged into another listing keep their old address working (src/data/helpers-moved.yaml).
const moved = parse(readFileSync('./src/data/helpers-moved.yaml', 'utf8')) ?? {};

// Static site. Every push to GitHub rebuilds it; nothing runs on a server.
export default defineConfig({
  site: 'https://spiteivist.com',
  trailingSlash: 'always',
  integrations: [mdx(), zineAssets()],
  // old addresses that moved. The Receipt's local help list grew into The Helpers.
  redirects: {
    '/toolkit/local/': '/helpers/',
    ...Object.fromEntries(Object.entries(moved).map(([from, into]) => [`/helpers/${from}/`, `/helpers/${into}/`])),
  },
});
