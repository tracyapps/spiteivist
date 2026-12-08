import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { CollectionEntry } from 'astro:content';

type Zine = CollectionEntry<'zines'>;
export const artRoot = resolve('src/zine-art');

export function artUrl(issue: string, file: string) {
  return `/zines/${issue}/art/${file}`;
}

export function hasZineFile(issue: string, file: string) {
  return existsSync(join(artRoot, issue, file));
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
  const files = ['fonts.css', 'cover.webp', 'reading.pdf', 'booklet.pdf'];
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

export function bookletSides<T>(pages: T[]) {
  const padded: (T | null)[] = [...pages];
  while (padded.length % 4) padded.splice(padded.length - 1, 0, null);
  const sides = [];
  for (let left = 0, right = padded.length - 1; left < right; left += 2, right -= 2) {
    sides.push([padded[right], padded[left]], [padded[left + 1], padded[right - 1]]);
  }
  return sides;
}
