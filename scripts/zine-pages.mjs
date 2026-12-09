import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { isMap, isSeq, parseDocument, stringify } from 'yaml';

export const zineSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function registerPages(issue, pages) {
  if (!pages.length) return 0;
  const folder = resolve('src/content/zines', issue);
  const manifest = join(folder, 'index.mdx');
  const lock = join(folder, '.register-pages');
  await mkdir(folder, { recursive: true });
  for (let attempt = 0; ; attempt++) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (attempt >= 100) throw new Error(`Could not lock ${manifest} for a page update.`);
      await delay(50);
    }
  }

  try {
    // Respect the existing collection filename and keep everything after its frontmatter.
    const path = existsSync(manifest) || !existsSync(join(folder, 'index.md'))
      ? manifest : join(folder, 'index.md');
    const existing = await readFile(path, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    const draft = {
      title: issue[0].toUpperCase() + issue.slice(1).replaceAll('-', ' '),
      date: new Date().toLocaleDateString('en-CA'),
      summary: '',
      draft: true,
    };
    const text = existing ?? `---\n${stringify(draft)}---\n`;
    const front = /^---(\r?\n)([\s\S]*?)^---(?:\r?\n|$)/m.exec(text);
    if (!front || front.index !== 0) throw new Error(`No YAML frontmatter found in ${path}.`);
    const doc = parseDocument(front[2]);
    if (doc.errors.length || !isMap(doc.contents)) throw new Error(`Check the YAML frontmatter in ${path}.`);
    if (!doc.has('artPages')) doc.set('artPages', doc.createNode([]));
    const list = doc.get('artPages', true);
    if (!isSeq(list)) throw new Error(`artPages must be a list in ${path}.`);

    const known = new Set(list.items.filter(isMap).map(entry => entry.get('id')));
    let added = 0;
    for (const id of pages) {
      if (known.has(id)) continue;
      const numberedPage = /^(?:p|page-)(\d+)$/.exec(id);
      const label = numberedPage ? `Page ${numberedPage[1]}` : id[0].toUpperCase() + id.slice(1).replaceAll('-', ' ');
      const page = doc.createNode({ id, label });
      if (id === 'cover') list.items.unshift(page);
      else list.add(page);
      known.add(id);
      added++;
    }
    if (added) {
      const [, newline] = front;
      const updated = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replaceAll('\n', newline);
      const temp = join(lock, basename(path));
      await writeFile(temp, `---${newline}${updated}---${newline}${text.slice(front[0].length)}`);
      await rename(temp, path);
    }
    return added;
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [issue] = process.argv.slice(2);
  if (!issue || !zineSlug.test(issue)) {
    console.error('Usage: npm run zine:register -- issue-slug');
    process.exit(1);
  }
  const folder = resolve('src/zine-art', issue);
  const entries = await readdir(folder, { withFileTypes: true });
  const pages = entries.filter(entry => entry.isDirectory() && zineSlug.test(entry.name)
    && ['art.json', 'art.html', 'art.css'].every(file => existsSync(join(folder, entry.name, file))))
    .map(entry => entry.name).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  if (!pages.length) throw new Error(`No imported art pages found for ${issue}.`);
  const added = await registerPages(issue, pages);
  console.log(`Registered ${added} new page${added === 1 ? '' : 's'} for ${issue} (${pages.length} imported).`);
}
