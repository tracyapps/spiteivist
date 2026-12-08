// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// Static site. Every push to GitHub rebuilds it; nothing runs on a server.
export default defineConfig({
  site: 'https://spiteivist.com',
  trailingSlash: 'always',
  integrations: [mdx()],
  // old addresses that moved. The Receipt's local help list grew into The Helpers.
  redirects: {
    '/toolkit/local/': '/helpers/',
  },
});
