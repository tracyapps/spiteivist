import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { launchChrome } from './zine-chrome.mjs';

const [issue, site = 'http://localhost:4321', distFolder = 'dist'] = process.argv.slice(2);
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(issue ?? '')) {
  console.error('Usage: npm run zine:pdf -- issue-slug [http://localhost:4321 | --dist [dist-folder]]');
  process.exit(1);
}

const output = resolve('src/zine-art', issue);
const chrome = process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/web/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find(existsSync);
if (!chrome) throw new Error('Set CHROME_PATH to a Chrome or Chromium executable.');

const dist = site === '--dist' ? resolve(distFolder) : null;
const scratch = dist ? await mkdtemp(join(tmpdir(), 'spite-zine-layout-')) : null;
let browser;

function pagePath(layout) {
  return `/zines/${issue}/print/${layout}/`;
}

try {
  if (!dist) {
    const response = await fetch(new URL(pagePath('reading'), site), { signal: AbortSignal.timeout(15000) })
      .catch(error => { throw new Error(`Could not reach the Astro server at ${site}.`, { cause: error }); });
    if (!response.ok) throw new Error(`Check the print layout at ${site}${pagePath('reading')}.`);
  }

  browser = await launchChrome(chrome, dist ? ['--allow-file-access-from-files'] : []);
  const { call, evaluate, navigate } = browser;
  await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1000, height: 1200, deviceScaleFactor: 1, mobile: false });

  async function openLayout(layout) {
    const route = pagePath(layout);
    let url;
    if (dist) {
      const source = await readFile(join(dist, route, 'index.html'), 'utf8');
      const file = join(scratch, `${layout}.html`);
      const local = source.replace(/\b(href|src)="\/(?!\/)([^"]+)"/g,
        (_, attr, path) => `${attr}="${pathToFileURL(join(dist, path)).href}"`);
      await writeFile(file, local);
      url = pathToFileURL(file).href;
    } else {
      url = new URL(route, site).href;
    }
    await navigate(url);
    return evaluate(`(async () => {
      if (document.body.dataset.zinePrint !== ${JSON.stringify(layout)}) throw new Error('Print layout missing.');
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, img => img.decode()));
      return Array.from(document.querySelectorAll('.print-slot .zine-art'), art => art.dataset.zineArt.split('/')[1]);
    })()`);
  }

  async function print() {
    await call('Emulation.setEmulatedMedia', { media: 'print' });
    await evaluate('document.fonts.ready.then(() => true)');
    const result = await call('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
    await call('Emulation.setEmulatedMedia', { media: 'screen' });
    return Buffer.from(result.data, 'base64');
  }

  const pages = await openLayout('reading');
  if (!pages.length) throw new Error('There are no pages to export.');
  const clip = await evaluate(`(() => {
    const { x, y, width, height } = document.querySelector('.exp-artboard').getBoundingClientRect();
    return { x: x + scrollX, y: y + scrollY, width, height, scale: 1 };
  })()`);
  const screenshot = await call('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
  const cover = await sharp(Buffer.from(screenshot.data, 'base64')).resize({ width: 660, withoutEnlargement: true })
    .webp({ quality: 88 }).toBuffer();
  const outputs = new Map([['cover.webp', cover], ['reading.pdf', await print()]]);
  if (pages.length > 1) {
    await openLayout('booklet');
    outputs.set('booklet.pdf', await print());
  }

  outputs.set('pdf-pages.json', JSON.stringify(pages) + '\n');
  for (const [name, data] of outputs) {
    const temporary = join(output, `.${name}.next`);
    await writeFile(temporary, data);
    await rename(temporary, join(output, name));
    console.log(`Saved ${issue}/${name}`);
  }
  if (pages.length === 1) await rm(join(output, 'booklet.pdf'), { force: true });
} finally {
  await browser?.close();
  if (scratch) await rm(scratch, { recursive: true, force: true });
}
