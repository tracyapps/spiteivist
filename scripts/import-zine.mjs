import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import postcss from 'postcss';
import sharp from 'sharp';
import { ELEMENT_NODE, parse, renderSync, walkSync } from 'ultrahtml';
import { registerPages, zineSlug } from './zine-pages.mjs';

const [file, issue, page] = process.argv.slice(2);
if (!file || !issue || !page || !zineSlug.test(issue) || !zineSlug.test(page)) {
  console.error('Usage: npm run zine:import -- path/to/export.html issue-slug page-slug');
  process.exit(1);
}

const source = dirname(resolve(file));
const output = resolve('src/zine-art', issue, page);
const scratch = await mkdtemp(join(tmpdir(), 'exp-zine-'));
const size = value => /^\d+(?:\.\d+)?px$/.test(value ?? '') ? Number.parseFloat(value) : 0;
const rounded = value => Number(value.toFixed(6));

try {
  const document = parse(await readFile(file, 'utf8'));
  const elements = [];
  walkSync(document, node => { if (node.type === ELEMENT_NODE) elements.push(node); });

  const boards = elements.filter(node => node.attributes['data-exp-artboard-id']);
  const body = elements.find(node => node.name === 'body');
  const linked = elements.filter(node => node.name === 'link' && node.attributes.rel === 'stylesheet');
  if (!body || boards.length !== 1 || !linked.length) {
    throw new Error('Choose the EXP HTML file for a single artboard, with its linked stylesheet beside it.');
  }

  const board = boards[0];
  const boardId = board.attributes.id;
  const scope = `[data-zine-art="${issue}/${page}"]`;
  const css = postcss.root();
  for (const link of linked) {
    const path = localPath(source, link.attributes.href);
    css.append(postcss.parse(await readFile(path, 'utf8'), { from: path }).nodes);
  }

  const nodes = new Map(elements.filter(node => node.attributes.id?.startsWith('exp-'))
    .map(node => [node.attributes.id, node]));
  const dimensions = new Map();
  css.walkRules(rule => {
    const id = /^#(exp-[\w-]+)$/.exec(rule.selector)?.[1];
    if (!nodes.has(id)) return;
    const geometry = dimensions.get(id) ?? {};
    rule.walkDecls(/^(width|height)$/, decl => { if (size(decl.value)) geometry[decl.prop] = size(decl.value); });
    dimensions.set(id, geometry);
  });

  const { width, height } = dimensions.get(boardId) ?? {};
  if (!width || !height) throw new Error('Could not find the artboard’s pixel dimensions in the EXP stylesheet.');

  const renamed = new Map([...nodes.keys()].map(id => [id, `${issue}--${page}--${id}`]));
  const originalIds = new Map([...renamed].map(([id, name]) => [name, id]));
  const normalized = new Map();
  const fonts = new Set();
  const assetJobs = new Map();
  const assets = [];
  const responsivePx = value => Number(value) === 0 ? '0' : `${rounded(Number(value) / width * 100)}cqw`;

  for (const [id, node] of nodes) {
    node.attributes.id = renamed.get(id);
    if (node.name === 'img') node.attributes.decoding = 'async';
  }

  // The standalone preview and the site use the same CSS and artwork.
  css.walkRules(rule => {
    const id = /^#(exp-[\w-]+)/.exec(rule.selector)?.[1];
    if (id && !nodes.has(id)) {
      rule.remove();
      return;
    }
    if (id === boardId) {
      rule.selector = rule.selector.replace(`#${id}`, `#${renamed.get(id)}`);
      rule.walkDecls(/^(width|height)$/, decl => decl.remove());
    } else if (id) {
      rule.selector = rule.selector.replace(`#${id}`, `#${renamed.get(id)}`);
    } else if (rule.selector === ':root') {
      rule.selector = scope;
    } else if (/^(html, body|html|body)$/.test(rule.selector)) {
      rule.remove();
      return;
    } else {
      rule.selectors = rule.selectors.map(selector => `${scope} ${selector}`);
    }

    rule.walkDecls(decl => {
      if (decl.prop === 'font-family') fonts.add(decl.value);
      const isOuter = id && nodes.get(id).parent === board && rule.selector === `#${renamed.get(id)}`;
      const axis = /^(left|right|width)$/.test(decl.prop) ? width
        : /^(top|bottom|height)$/.test(decl.prop) ? height : 0;
      if (isOuter && axis && /^-?[\d.]+px$/.test(decl.value)) {
        decl.value = `${rounded(Number.parseFloat(decl.value) / axis * 100)}%`;
        return;
      }
      if (decl.prop === 'clip-path') {
        decl.value = decl.value.replace(/url\(["']?#(exp-[\w-]+)["']?\)/g, (_, clipId) => {
          const clip = nodes.get(clipId);
          const box = dimensions.get(id);
          if (!clip || clip.attributes.clipPathUnits !== 'userSpaceOnUse') {
            return `url(#${renamed.get(clipId) ?? clipId})`;
          }
          if (!box?.width || !box?.height) throw new Error(`Clip ${clipId} needs explicit layer dimensions.`);
          const key = `${clipId}-${box.width}-${box.height}`;
          if (!normalized.has(key)) {
            const clipName = `${renamed.get(clipId)}-scaled-${normalized.size}`;
            const group = {
              type: ELEMENT_NODE, name: 'g',
              attributes: { transform: `scale(${1 / box.width} ${1 / box.height})` },
              children: clip.children,
            };
            clip.parent.children.push({
              ...clip, attributes: { ...clip.attributes, id: clipName, clipPathUnits: 'objectBoundingBox' },
              children: [group],
            });
            normalized.set(key, clipName);
          }
          return `url(#${normalized.get(key)})`;
        });
      }

      // Matrix translation is stored as unitless pixels by EXP. The other matrix entries are ratios.
      if (decl.prop === 'transform') {
        decl.value = decl.value.replace(/matrix\(([^)]+)\)/g, (matrix, entries) => {
          const parts = entries.split(',').map(Number);
          if (parts.length !== 6 || parts.some(entry => !Number.isFinite(entry))) return matrix;
          const [a, b, c, d, x, y] = parts;
          return `translate(${responsivePx(x)}, ${responsivePx(y)}) matrix(${a}, ${b}, ${c}, ${d}, 0, 0)`;
        });
      }
      decl.value = decl.value.replace(/url\([^)]+\)|"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|(-?(?:\d*\.\d+|\d+))px\b/g,
        (match, value) => value === undefined ? match : responsivePx(value));
      for (const match of decl.value.matchAll(/url\(\s*["']?(assets\/[^"')]+)["']?\s*\)/g)) {
        assets.push({ original: match[1], update: url => { decl.value = decl.value.replaceAll(match[1], url); } });
      }
    });
  });

  for (const element of elements) {
    for (const attribute of ['src', 'poster']) {
      const original = element.attributes[attribute];
      if (!original?.startsWith('assets/')) continue;
      assets.push({
        original,
        box: dimensions.get(originalIds.get(element.attributes.id)),
        update: url => { element.attributes[attribute] = url; },
      });
    }
    for (const attribute of ['href', 'xlink:href']) {
      const value = element.attributes[attribute];
      if (value?.startsWith('#') && renamed.has(value.slice(1))) element.attributes[attribute] = `#${renamed.get(value.slice(1))}`;
    }
  }

  for (const { original, box } of assets) {
    const previous = assetJobs.get(original) ?? 0;
    const limit = box ? Math.ceil(Math.max(box.width ?? 0, box.height ?? 0) * 2) : 2200;
    assetJobs.set(original, Math.max(previous, limit));
  }

  await mkdir(join(scratch, 'assets'));
  const files = new Map();
  let index = 0;
  for (const [original, limit] of assetJobs) {
    const path = localPath(source, original);
    const ext = extname(path).toLowerCase();
    const compression = /\.(png|jpe?g|webp|avif)$/.test(ext);
    const stem = basename(path, ext).replace(/-[0-9a-f]{64}$/, '').replace(/[^a-zA-Z0-9-]/g, '-');
    const prefix = `${String(++index).padStart(2, '0')}-${stem}`;
    const url = `assets/${prefix}${compression ? '.webp' : ext}`;
    if (compression) {
      await sharp(path).resize({ width: limit, height: limit, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 86, alphaQuality: 95, effort: 5 }).toFile(join(scratch, url));
    } else {
      await writeFile(join(scratch, url), await readFile(path));
    }
    files.set(original, url);
  }
  for (const entry of assets) entry.update(files.get(entry.original));

  const markup = body.children.map(renderSync).join('').trim();
  const base = `${scope} { position: relative; container-type: inline-size; width: 100%; }
${scope} > .exp-artboard { width: 100%; aspect-ratio: ${width} / ${height}; }
${scope} > .exp-artboard > .exp-node { translate: calc(var(--zine-x, 0px) * var(--depth, 0)) calc(var(--zine-y, 0px) * var(--depth, 0) + var(--zine-scroll, 0px) * var(--scroll-depth, 0)); }
${scope} > .exp-artboard > .exp-node:focus-within { translate: none; }
${scope} > svg[width="0"] { position: absolute; }
`;
  await writeFile(join(scratch, 'art.html'), markup + '\n');
  await writeFile(join(scratch, 'art.css'), base + '\n' + css.toString());
  await writeFile(join(scratch, 'art.json'), JSON.stringify({ width, height, fonts: [...fonts] }, null, 2) + '\n');
  await writeFile(join(scratch, 'index.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${issue} / ${page}</title>
  <link rel="stylesheet" href="art.css">
  <link rel="stylesheet" href="../fonts.css">
  <link rel="stylesheet" href="layers.css">
  <style>body{margin:0;background:#f4f3f0}main{width:min(90%, 900px);margin:5vw auto}</style>
</head>
<body><main data-zine-art="${issue}/${page}">
${markup}
</main></body>
</html>
`);

  const edition = dirname(output);
  await mkdir(edition, { recursive: true });
  await writeFile(join(edition, 'fonts.css'), '/* Map EXP font names to self-hosted web fonts here. */\n', { flag: 'wx' }).catch(ignoreExisting);
  await installPage(scratch, output);
  const registered = await registerPages(issue, [page]);
  console.log(`Imported ${issue}/${page}: ${width} × ${height}, ${assetJobs.size} images.`);
  console.log(registered ? 'Added the page to the issue’s reading order.' : 'Kept the page’s existing reading-order entry.');
  console.log('Map these faces in fonts.css:', [...fonts].join(', ') || '(none exported)');
} finally {
  await rm(scratch, { recursive: true, force: true });
}

function localPath(folder, url) {
  const path = resolve(folder, decodeURIComponent(url));
  const inside = relative(folder, path);
  if (!inside || inside === '..' || inside.startsWith('../') || isAbsolute(inside) || url.includes(':')) {
    throw new Error(`Expected an export-local asset: ${url}`);
  }
  return path;
}

function ignoreExisting(error) {
  if (error.code !== 'EEXIST') throw error;
}

async function installPage(generated, destination) {
  const edition = dirname(destination);
  const lock = join(edition, `.${basename(destination)}-import`);
  try {
    await mkdir(lock);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error(`An import is already replacing ${destination}.`);
  }

  const next = join(lock, 'next');
  const previous = join(lock, 'previous');
  let displaced = false;
  try {
    await cp(generated, next, { recursive: true });
    const generatedNames = new Set(await readdir(generated));
    const existing = await readdir(destination).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    for (const name of existing) {
      if (!generatedNames.has(name)) {
        await cp(join(destination, name), join(next, name), { recursive: true });
      }
    }
    await writeFile(join(next, 'layers.css'), '/* Use --depth and --scroll-depth on the layers you want to move. */\n', { flag: 'wx' }).catch(ignoreExisting);
    if (existing.length) {
      await rename(destination, previous);
      displaced = true;
    }
    await rename(next, destination);
    displaced = false;
  } catch (error) {
    if (displaced) {
      try {
        await rename(previous, destination);
        displaced = false;
      } catch {
        throw new Error(`Could not restore ${destination}. The previous page is in ${previous}.`, { cause: error });
      }
    }
    throw error;
  } finally {
    if (!displaced) await rm(lock, { recursive: true, force: true });
  }
}
