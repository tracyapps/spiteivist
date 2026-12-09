export const zineAssetTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

export default function zineAssets() {
  return {
    name: 'zine-assets',
    hooks: {
      'astro:config:setup': ({ injectRoute, command }) => {
        const entrypoint = command === 'dev' ? 'zine-asset-dev.ts' : 'zine-asset-route.ts';
        // A literal extension tells Astro these are files, so its page slash rule doesn't apply.
        for (const extension of Object.keys(zineAssetTypes)) {
          injectRoute({
            pattern: `/zines/[slug]/art/[...file]${extension}`,
            entrypoint: `./src/integrations/${entrypoint}`,
            prerender: command !== 'dev',
          });
        }
      },
    },
  };
}
