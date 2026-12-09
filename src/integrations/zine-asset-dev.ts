import { extname } from 'node:path';
import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { getArtFiles, serveZineAsset } from '../lib/zine-art';

export const GET: APIRoute = async ({ params, url }) => {
  if (!params.slug) return new Response(null, { status: 404 });
  const zine = await getEntry('zines', params.slug);
  const file = `${params.file ?? ''}${extname(url.pathname)}`;
  // Check the art folder on each request so a running dev server sees new imports.
  if (!zine?.data.artPages.length || !getArtFiles(zine).includes(file)) {
    return new Response(null, { status: 404 });
  }
  return serveZineAsset(zine.id, file);
};
