import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import type { APIRoute } from 'astro';
import { artRoot, getArtFiles } from '../../../../lib/zine-art';
import { getZines } from '../../../../lib/zines';

const types: Record<string, string> = {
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

export async function getStaticPaths() {
  return (await getZines()).filter(zine => zine.data.artPages.length).flatMap(zine =>
    getArtFiles(zine).map(file => ({
      params: { slug: zine.id, file },
      props: { path: join(artRoot, zine.id, file) },
    })));
}

export const GET: APIRoute = async ({ props }) => new Response(
  new Uint8Array(await readFile(props.path)),
  { headers: { 'Content-Type': types[extname(props.path)] ?? 'application/octet-stream' } },
);
