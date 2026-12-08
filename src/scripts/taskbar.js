/*
  The taskbar and "no mystery links".
    1. The first-visit toast: "Want your desktop to stick around?" (text in src/data/site.json -> memory)
    2. The Remember switch in the taskbar (change your mind any time)
    3. Where a link goes, shown like a browser's status bar:
         links inside a window      -> a little bubble at the bottom of that window
         links inside the browser   -> the bubble at the bottom of the browser window (pages tell us via bridge.js)
         everything else            -> the status line in the taskbar
    4. Tooltips on desktop icons for outside sites (EXP[design], *doku, grad[hue]ly). Escape hides them.
*/
import { spite } from './spiteos.js';
import { remember } from './remember.js';

const DOMAIN = 'spiteivist.com';

/* ---------- 1 + 2. asking before remembering ---------- */
const toast = document.getElementById('toast');
const memSwitch = document.getElementById('memory');
const drawSwitch = () => memSwitch.setAttribute('aria-checked', remember.answer() === 'yes');

const answered = yes => {
  const hadFocus = toast.contains(document.activeElement);
  if (yes) remember.agree(); else remember.decline();
  toast.hidden = true;
  drawSwitch();
  spite.say(yes ? 'Your desktop will be remembered in this browser.' : 'Nothing will be remembered. Your changes last until you leave.');
  if (hadFocus) memSwitch.focus();   // focus lands on the switch they can use to change their mind
};
document.getElementById('toast-yes').addEventListener('click', () => answered(true));
document.getElementById('toast-no').addEventListener('click', () => answered(false));
memSwitch.addEventListener('click', () => answered(remember.answer() !== 'yes'));
toast.hidden = remember.answer() !== null;   // only ask people who haven't answered
drawSwitch();

/* ---------- 3. where does this link go? ---------- */
const statusUrl = document.getElementById('status-url');
const status = document.getElementById('status');

// turns a link into what a browser's status bar would say
const describe = href => {
  let u;
  try { u = new URL(href, location.href); } catch { return null; }
  if (u.protocol === 'mailto:') return { text: 'Email ' + u.pathname, ext: true };
  if (!/^https?:$/.test(u.protocol)) return null;
  if (u.origin === location.origin) return { text: DOMAIN + u.pathname + u.hash, ext: false };
  const path = (u.pathname + u.search).replace(/\/$/, '');
  return { text: u.host.replace(/^www\./, '') + path, ext: true };
};
// what counts as a link: real links, buttons that open site pages, and icons for outside sites
const LINK = 'a[href], [data-page], [data-site]';
const targetOf = el => {
  if (el.dataset.site) return describe(el.dataset.site);
  if (el.dataset.page) return describe(el.dataset.page);
  return describe(el.getAttribute('href'));
};
const draw = (box, info) => {
  if (!box) return;
  const out = box === statusUrl;
  if (!info) { box.hidden = true; if (out) status.classList.remove('showing'); return; }
  box.textContent = info.text;
  box.classList.toggle('ext', info.ext);
  box.hidden = false;
  if (out) status.classList.add('showing');
};
const boxFor = el => el.closest('.win')?.querySelector('.statusline') || statusUrl;

let hovered = null, focused = null, shown = null;
const refresh = () => {
  const el = hovered || focused;
  const box = el ? boxFor(el) : null;
  if (shown && shown !== box) draw(shown, null);
  if (el) draw(box, targetOf(el));
  shown = box;
};
document.addEventListener('pointerover', e => { hovered = e.target.closest?.(LINK) || null; refresh(); });
document.addEventListener('pointerout', e => { if (!e.relatedTarget) { hovered = null; refresh(); } });
document.addEventListener('focusin', e => { focused = e.target.closest?.(LINK) || null; refresh(); });
document.addEventListener('focusout', () => { focused = null; refresh(); });

// pages inside the browser window tell us what link is being pointed at (see bridge.js)
const browserLine = document.querySelector('#w-browser .statusline');
window.addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || !('spiteHover' in e.data)) return;
  draw(browserLine, e.data.spiteHover ? describe(e.data.spiteHover) : null);
});

/* ---------- 4. tooltips for outside sites: Escape hides them (WCAG 1.4.13) ---------- */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.has-tip:hover, .has-tip:focus-visible').forEach(t => t.classList.add('tip-off'));
});
const tipBack = e => { const t = e.target.closest?.('.has-tip'); if (t) t.classList.remove('tip-off'); };
document.addEventListener('pointerleave', tipBack, true);
document.addEventListener('focusout', tipBack);
