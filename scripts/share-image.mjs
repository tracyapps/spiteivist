// Makes public/share.png (1200 x 630), the picture social sites show for spiteivist.com links.
// The picture itself is plain HTML + CSS: scripts/share-card/card.html. Edit that, then run `npm run share:image`.
// Uses the same headless Chrome as the zine export (set CHROME_PATH if it can't find Chrome).
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChrome } from './zine-chrome.mjs';

const chrome = process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/web/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find(existsSync);
if (!chrome) throw new Error('Set CHROME_PATH to a Chrome or Chromium executable.');

// swap each <!--icon:name--> for the real src/icons/name.svg, so the picture always uses the site's current icons
const cardFolder = resolve('scripts/share-card');
let html = await readFile(join(cardFolder, 'card.html'), 'utf8');
for (const [mark, name] of html.matchAll(/<!--icon:([a-z0-9-]+)-->/g)) {
  html = html.replace(mark, await readFile(resolve('src/icons', `${name}.svg`), 'utf8'));
}
// the filled-in copy sits next to card.html so its font paths still work, and is deleted afterwards
const filled = join(cardFolder, '.card-filled.html');
await writeFile(filled, html);

let browser;
try {
  // (--no-sandbox only when run as root, e.g. in a cloud container; never needed on a Mac)
  browser = await launchChrome(chrome, ['--allow-file-access-from-files', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])]);
  const { call, evaluate, navigate } = browser;
  await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await navigate(pathToFileURL(filled).href);
  await evaluate('document.fonts.ready.then(() => true)');
  const shot = await call('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
  await writeFile(resolve('public/share.png'), Buffer.from(shot.data, 'base64'));
  console.log('Saved public/share.png');
} finally {
  await browser?.close();
  await rm(filled, { force: true });
}
