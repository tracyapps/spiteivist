/*
  SpiteOS: the desktop.
  Opens, closes, focuses and drags windows; runs the browser window that shows site pages;
  the Motion switch (in the taskbar); the clock; and the Dustbin of History.

  The other scripts (player, toys, wallpapers, chair, start) import `spite` from here.

  Ways to open things, from any HTML on the desktop:
    data-open="w-player"                   open a window
    data-page="/toolkit/" data-title="…"   open a site page in the browser window
    data-chair="zine" data-about="…"       open Pull up a chair (see chair.js)

  On phones (760px wide or less) the desktop is a home screen: each window opens full screen like an app,
  site pages open as themselves (normal links), and the phone's back button or the Back button in
  the button bar (phone.js) closes the app on top. See "phones" below.

  What a visitor changes (wallpaper, binned .exe files, Pause motion...) is remembered in their own
  browser by remember.js.
*/
import { remember } from './remember.js';

const root = document.documentElement;
const desk = document.getElementById('desk');
const live = document.getElementById('live');
const frame = document.getElementById('frame');
const wide = window.matchMedia('(min-width: 761px)');
const DOMAIN = 'spiteivist.com';

const say = text => { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); };
const calm = () => root.classList.contains('calm');

/* ---------- the Motion switch in the taskbar (also tells the page inside the browser window) ---------- */
// "calm" means motion is paused. The switch reads "Motion: on/off", so it's checked when calm is off.
const calmBtn = document.getElementById('calm');
const tellFrame = () => { try { frame.contentWindow.postMessage({ spiteCalm: calm() }, location.origin); } catch { /* not loaded yet */ } };
const setCalm = on => {
  root.classList.toggle('calm', on);
  calmBtn.setAttribute('aria-checked', !on);
  tellFrame();
};
// a choice made with the switch wins; otherwise follow the device's reduced-motion setting
setCalm(remember.get('calm') ?? matchMedia('(prefers-reduced-motion: reduce)').matches);
calmBtn.addEventListener('click', () => { setCalm(!calm()); remember.set('calm', calm()); });
frame.addEventListener('load', tellFrame);

/* ---------- clock ---------- */
const clock = document.getElementById('clock');
const tickClock = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
tickClock();
setInterval(tickClock, 20000);

/* ---------- windows: open, close, bring to front, drag ---------- */
let z = 20;
const opener = {};
const front = w => { w.style.zIndex = ++z; };
const icons = desk.querySelector('.icons');
// new windows open to the right of the desktop icons (however many columns the screen height gives them)
const place = w => {
  if (!wide.matches || w.classList.contains('max')) return;
  const W = desk.clientWidth, H = desk.clientHeight;
  const clear = icons.offsetLeft + icons.offsetWidth + 16;
  w.style.left = Math.max(clear, Math.min(parseFloat(w.dataset.x) * W, W - w.offsetWidth - 16)) + 'px';
  w.style.top = Math.max(12, Math.min(parseFloat(w.dataset.y) * H, H - w.offsetHeight - 16)) + 'px';
};
// when the screen is resized, pull open windows back inside the desktop (without moving them otherwise)
const keepIn = w => {
  if (!wide.matches || w.classList.contains('max')) return;
  const W = desk.clientWidth, H = desk.clientHeight;
  w.style.left = Math.max(0, Math.min(w.offsetLeft, W - w.offsetWidth - 8)) + 'px';
  w.style.top = Math.max(0, Math.min(w.offsetTop, H - w.offsetHeight - 8)) + 'px';
};
let resizing;
window.addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => desk.querySelectorAll('.win:not([hidden])').forEach(keepIn), 120); });
/* ---------- phones: every window opens full screen, like an app ----------
   apps     the windows open on the phone, newest last (the one on top is the one you see)
   history  opening the first app adds one step to the browser's history, so the phone's own back gesture
            (and the Back button in the button bar) closes the app instead of leaving the site.
   inert    while an app is open, everything under it is skipped by the keyboard and screen readers. */
const phone = () => !wide.matches;
const apps = [];
const homeScreen = [...desk.querySelectorAll('[data-home-screen]')];
const phTitle = document.querySelector('[data-ph-title]');
let skipPop = false;   // true while we step back through history ourselves
const drawApps = () => {
  const on = phone() && apps.length > 0;
  const top = on ? document.getElementById(apps[apps.length - 1]) : null;
  desk.querySelectorAll('.win').forEach(w => { w.inert = on && w !== top; });
  homeScreen.forEach(el => { el.inert = on; });
  root.classList.toggle('app-open', on);
  if (phTitle) phTitle.textContent = top ? top.querySelector('.bar h2').textContent : phTitle.dataset.home;
  window.dispatchEvent(new CustomEvent('spite:apps', { detail: on ? apps.length : 0 }));
};
const rememberApp = id => {
  const i = apps.indexOf(id);
  if (i > -1) apps.splice(i, 1);
  // one history step for all the apps; it remembers the one on top (start.js reopens it if the page reloads)
  if (!apps.length && !history.state?.spiteApp) history.pushState({ spiteApp: id }, '');
  else history.replaceState({ spiteApp: id }, '');
  apps.push(id);
};
const forgetApp = w => {
  const i = apps.indexOf(w.id);
  if (i > -1) apps.splice(i, 1);
  return i > -1;
};

const open = (id, { focus = true, from = null } = {}) => {
  const w = document.getElementById(id);
  if (!w) return;
  const wasOpen = !w.hidden;
  w.hidden = false;
  if (!wasOpen) { place(w); w.classList.remove('pop'); void w.offsetWidth; w.classList.add('pop'); }
  front(w);
  if (from) opener[id] = from;
  if (phone()) { rememberApp(id); drawApps(); w.scrollTop = 0; }
  if (focus) w.querySelector('.x').focus();
};
// fromHistory: the browser's back already took the history step (see popstate below)
const close = (w, { fromHistory = false } = {}) => {
  w.hidden = true;
  const wasApp = forgetApp(w);
  if (wasApp && !fromHistory && !apps.length && history.state?.spiteApp) { skipPop = true; history.back(); }
  drawApps();
  const top = apps.length ? document.getElementById(apps[apps.length - 1]) : null;
  if (top) { top.querySelector('.x').focus(); return; }
  const back = opener[w.id];
  if (back && document.contains(back) && back.offsetParent) back.focus(); else desk.focus();
};
// the phone's back (or the Back button): close the app on top; keep a history step if more apps are still open
window.addEventListener('popstate', () => {
  if (skipPop) { skipPop = false; return; }
  if (!apps.length) return;
  close(document.getElementById(apps[apps.length - 1]), { fromHistory: true });
  if (apps.length) history.pushState({ spiteApp: apps[apps.length - 1] }, '');
});
// Home (in the button bar): close every app
window.addEventListener('spite:home', () => {
  desk.querySelectorAll('.win:not([hidden])').forEach(w => { w.hidden = true; });
  apps.length = 0;
  if (history.state?.spiteApp) { skipPop = true; history.back(); }
  drawApps();
  window.scrollTo(0, 0);
  desk.focus();
});
wide.addEventListener('change', drawApps);

/* ---------- the browser window: site pages open here, full page ---------- */
const bw = document.getElementById('w-browser');
const addr = document.getElementById('addr');
const btitle = document.getElementById('w-browser-t');
const backB = document.getElementById('back');
const fwdB = document.getElementById('fwd');
const outB = document.getElementById('b-out');
const maxi = document.getElementById('maxi');
let hist = [], hi = -1;           // history of { path, title }
const titles = {};                // remembered page titles, by path

const show = (path, load = true) => {
  const title = titles[path] || 'Spiteivist';
  addr.textContent = DOMAIN + path;
  btitle.textContent = title;
  frame.title = title;
  outB.href = path;
  if (load) frame.src = path;
  backB.disabled = hi <= 0;
  fwdB.disabled = hi >= hist.length - 1;
};
const push = path => {
  if (hist[hi] === path) return;
  hist = hist.slice(0, hi + 1);
  hist.push(path);
  hi = hist.length - 1;
};
const setMax = on => {
  bw.classList.toggle('max', on);
  maxi.setAttribute('aria-pressed', on);
  maxi.setAttribute('aria-label', on ? 'Exit full page' : 'Full page');
  if (!on) place(bw);
};
const browse = (path, { from = null, title = null } = {}) => {
  if (title) titles[path] = title;
  const fresh = bw.hidden;
  push(path);
  show(path);
  if (fresh) setMax(wide.matches);
  open('w-browser', { from });
  say(`Opened ${titles[path] || path} in the browser.`);
};
backB.addEventListener('click', () => { if (hi > 0) show(hist[--hi]); });
fwdB.addEventListener('click', () => { if (hi < hist.length - 1) show(hist[++hi]); });
document.getElementById('reload').addEventListener('click', () => { if (hi > -1) frame.contentWindow?.location.reload(); });
maxi.addEventListener('click', () => setMax(!bw.classList.contains('max')));

// pages inside the browser window say where they are (links clicked inside the page)
window.addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  const d = e.data || {};
  if (d.spitePage) {
    if (d.title) titles[d.spitePage] = d.title;
    if (hist[hi] !== d.spitePage) push(d.spitePage);
    show(d.spitePage, false);
  }
  if (d.spiteOpen) open(d.spiteOpen, { focus: true });
});

/* ---------- clicks and keys anywhere on the desktop ---------- */
// a ctrl/cmd/shift-click on a link still opens it in a new tab, as usual
const newTab = (e, el) => el.tagName === 'A' && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]');
  if (o && !newTab(e, o)) { e.preventDefault(); if (!o.dataset.dragged) open(o.dataset.open, { from: o }); }
  const p = e.target.closest('[data-page]');
  if (p && !newTab(e, p)) {
    e.preventDefault();
    if (phone()) location.href = p.dataset.page;   // phones: the page opens full screen, as itself
    else browse(p.dataset.page, { from: p, title: p.dataset.title });
  }
  const x = e.target.closest('.x');
  if (x) close(x.closest('.win'));
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const w = e.target.closest && e.target.closest('.win');
  if (w) close(w);
});
desk.addEventListener('pointerdown', e => { const w = e.target.closest('.win'); if (w) front(w); });
desk.querySelectorAll('.bar').forEach(bar => {
  let sx, sy, ox, oy, w;
  bar.addEventListener('pointerdown', e => {
    w = bar.closest('.win');
    if (!wide.matches || e.target.closest('button') || w.classList.contains('max')) return;
    bar.setPointerCapture(e.pointerId);
    sx = e.clientX; sy = e.clientY; ox = w.offsetLeft; oy = w.offsetTop;
  });
  bar.addEventListener('pointermove', e => {
    if (!bar.hasPointerCapture(e.pointerId)) return;
    w.dataset.moved = '1';
    w.style.left = Math.max(-w.offsetWidth + 80, Math.min(desk.clientWidth - 80, ox + e.clientX - sx)) + 'px';
    w.style.top = Math.max(0, Math.min(desk.clientHeight - 50, oy + e.clientY - sy)) + 'px';
  });
});
wide.addEventListener('change', () => desk.querySelectorAll('.win:not([hidden])').forEach(place));

/* ---------- the Dustbin of History ---------- */
const bin = document.getElementById('bin');
const binLabel = document.getElementById('bin-label');
const binBody = document.getElementById('bin-body');
const junk = [...desk.querySelectorAll('.sys')];
const dumped = [];
const nameOf = key => junk.find(j => j.dataset.sys === key)?.dataset.name || key;

const confetti = () => {
  if (calm()) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.setAttribute('aria-hidden', 'true');
  const cols = ['#ffd60a', '#ff86cc', '#5be3b5', '#6cd0ff', '#b9a3ff', '#fffdf8'];
  box.innerHTML = Array.from({ length: 70 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${cols[k % 6]};--x:${(Math.random() * 200 - 100).toFixed(0)}px;--r:${(Math.random() * 900).toFixed(0)}deg;animation-delay:${(Math.random() * .5).toFixed(2)}s"></i>`).join('');
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3000);
};
const restoreB = document.getElementById('restore-bin');
const lightB = document.getElementById('light-bin');
const binWin = document.getElementById('w-bin');
let lit = false;   // is the Dustbin of History on fire?
const drawBin = () => {
  binLabel.textContent = lit ? 'Dustbin of History (on fire)' : dumped.length ? `Dustbin of History (${dumped.length})` : 'Dustbin of History';
  binBody.textContent = lit
    ? `Contains: ${dumped.map(nameOf).join(', ')}. Burning, as it should be.`
    : dumped.length
      ? `Contains: ${dumped.map(nameOf).join(', ')}.`
      : 'Empty. For now. Drag a beige .exe in here, or open one and send it.';
  restoreB.hidden = !dumped.length;
  lightB.hidden = !dumped.length || lit;
};
// light it on fire: flames come out of the bin icon and its window looks charred (styles: .bin.lit, #w-bin.charred)
const setLit = (on, { quiet = false } = {}) => {
  lit = on;
  bin.classList.toggle('lit', on);
  binWin.classList.toggle('charred', on);
  remember.set('lit', on);
  drawBin();
  if (on && !quiet) {
    bin.classList.remove('wobble'); void bin.offsetWidth; bin.classList.add('wobble');
    say('The Dustbin of History is on fire.');
    if (binWin.contains(document.activeElement) || document.activeElement === document.body) restoreB.focus();
  }
};
// quiet: put it straight in the bin with no animation or announcement (used when restoring a visitor's desktop)
const dump = (key, { quiet = false } = {}) => {
  const icon = desk.querySelector(`[data-sys="${key}"]`);
  if (!icon || dumped.includes(key)) return;
  dumped.push(key);
  remember.set('binned', dumped);
  document.getElementById('w-' + key).hidden = true;
  drawBin();
  if (quiet) { icon.parentElement.hidden = true; return; }
  icon.classList.add('gone');
  setTimeout(() => { icon.parentElement.hidden = true; }, 450);
  bin.classList.remove('wobble'); void bin.offsetWidth; bin.classList.add('wobble');
  const left = junk.length - dumped.length;
  say(`${nameOf(key)} sent to the dustbin of history. ${left} left.`);
  if (!left) setTimeout(() => { open('w-purged'); confetti(); }, 500); else bin.focus();
};
remember.get('binned', []).forEach(key => dump(key, { quiet: true }));
if (remember.get('lit') && dumped.length) setLit(true, { quiet: true });
document.addEventListener('click', e => { const d = e.target.closest('[data-dump]'); if (d) dump(d.dataset.dump); });
lightB.addEventListener('click', () => setLit(true));
// "Light the bin on fire" from the all-uninstalled window: open the bin so they can watch
document.addEventListener('click', e => {
  if (!e.target.closest('[data-light]')) return;
  document.getElementById('w-purged').hidden = true;
  open('w-bin');
  setLit(true);
});

// dragging an .exe onto the bin (a bonus: every .exe can also be opened and sent with a button)
junk.forEach(icon => {
  let sx, sy, moved = false;
  const overBin = (x, y) => { const r = bin.getBoundingClientRect(); return x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20; };
  icon.addEventListener('pointerdown', e => {
    if (e.button) return;
    icon.setPointerCapture(e.pointerId);
    sx = e.clientX; sy = e.clientY; moved = false;
    delete icon.dataset.dragged;
  });
  icon.addEventListener('pointermove', e => {
    if (!icon.hasPointerCapture(e.pointerId)) return;
    if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) < 8) return;
    if (!moved) { moved = true; icon.dataset.dragged = '1'; icon.classList.add('dragging'); }
    icon.style.left = (e.clientX - 52) + 'px';
    icon.style.top = (e.clientY - 40) + 'px';
    bin.classList.toggle('over', overBin(e.clientX, e.clientY));
  });
  icon.addEventListener('pointerup', e => {
    if (!moved) return;
    icon.classList.remove('dragging');
    icon.style.left = icon.style.top = '';
    bin.classList.remove('over');
    if (overBin(e.clientX, e.clientY)) dump(icon.dataset.sys);
    setTimeout(() => delete icon.dataset.dragged, 0);
  });
});
const restore = () => {
  dumped.length = 0;
  remember.set('binned', []);
  setLit(false, { quiet: true });
  junk.forEach(i => { i.classList.remove('gone'); i.parentElement.hidden = false; });
  drawBin();
  document.getElementById('w-purged').hidden = true;
  document.getElementById('w-bin').hidden = true;
  say('The systems are back on the desktop. Go again.');
  junk[0]?.focus();
};
document.getElementById('restore').addEventListener('click', restore);
restoreB.addEventListener('click', restore);

export const spite = {
  open, close, browse, place, say, calm, wide, phone, desk, frame, dumped,
  current: () => (hi > -1 ? { path: hist[hi], title: titles[hist[hi]] } : null),
};
