import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import type { CollectionEntry } from 'astro:content';
import { zineAssetTypes } from '../integrations/zine-assets.mjs';

type Zine = CollectionEntry<'zines'>;
export const artRoot = resolve('src/zine-art');

export function artUrl(issue: string, file: string) {
  return `/zines/${issue}/art/${file}`;
}

export function hasZineFile(issue: string, file: string) {
  return existsSync(join(artRoot, issue, file));
}

export function hasZinePdf(zine: Zine, layout: 'reading' | 'booklet') {
  const folder = join(artRoot, zine.id);
  if (!existsSync(join(folder, `${layout}.pdf`))) return false;
  const manifest = join(folder, 'pdf-pages.json');
  if (!existsSync(manifest)) return layout === 'reading' && zine.data.artPages.length === 1;
  const pages = zine.data.artPages.map(page => page.id);
  return JSON.stringify(JSON.parse(readFileSync(manifest, 'utf8'))) === JSON.stringify(pages);
}

export function getArtPages(zine: Zine) {
  return zine.data.artPages.map(page => {
    const folder = join(artRoot, zine.id, page.id);
    const { width, height } = JSON.parse(readFileSync(join(folder, 'art.json'), 'utf8'));
    const html = readFileSync(join(folder, 'art.html'), 'utf8');
    const extras = join(folder, 'hotspots.html');
    return {
      ...page, width: Number(width), height: Number(height), html,
      hotspots: existsSync(extras) ? readFileSync(extras, 'utf8') : '',
    };
  });
}

export function getArtFiles(zine: Zine) {
  const root = join(artRoot, zine.id);
  const files = ['fonts.css', 'cover.webp'];
  for (const layout of ['reading', 'booklet'] as const) {
    if (hasZinePdf(zine, layout)) files.push(`${layout}.pdf`);
  }
  const subfiles = (dir: string) => {
    const folder = join(root, dir);
    return existsSync(folder) ? readdirSync(folder, { withFileTypes: true })
      .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
      .map(entry => `${dir}/${entry.name}`) : [];
  };
  files.push(...subfiles('fonts'));
  for (const { id } of zine.data.artPages) {
    files.push(`${id}/art.css`, `${id}/layers.css`, `${id}/index.html`, ...subfiles(`${id}/assets`));
  }
  return files.filter(file => existsSync(join(root, file)));
}

export async function serveZineAsset(issue: string, file: string) {
  const type = zineAssetTypes[extname(file) as keyof typeof zineAssetTypes];
  if (!type) return new Response(null, { status: 404 });
  try {
    const data = await readFile(join(artRoot, issue, file));
    return new Response(new Uint8Array(data), {
      headers: { 'Content-Type': type, ...(import.meta.env.DEV ? { 'Cache-Control': 'no-store' } : {}) },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Response(null, { status: 404 });
    throw error;
  }
}

export function bookletSides<T>(pages: T[]) {
  const padded: (T | null)[] = [...pages];
  while (padded.length % 4) padded.splice(padded.length - 1, 0, null);
  const sides = [];
  for (let left = 0, right = padded.length - 1; left < right; left += 2, right -= 2) {
    sides.push([padded[right], padded[left]], [padded[left + 1], padded[right - 1]]);
  }
  return sides;
}
