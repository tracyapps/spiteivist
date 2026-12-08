/*
  The phone version (screens 760px wide or less): the status bar, the pull-down shade, and the Back / Home / Menu buttons.
  The parts are in src/components/os/PhoneTop.astro and PhoneNav.astro. On laptops they're hidden and none of this matters.
  Inside SpiteOS's browser window (a page shown in a frame) none of this runs either.

    1. The shade: tap the status bar or Menu, or pull the status bar down. Escape, Close, a tap outside,
       or pushing it back up closes it. It's a real <dialog>, so the browser keeps keyboard focus inside it.
    2. The search in the shade: shows the apps and pages whose names match. Nothing typed leaves the page.
    3. Quick settings: Motion and Remember. On the home screen they flip the same switches as the laptop taskbar.
    4. Back: on the home screen, closes the app on top (spiteos.js listens for it). On a page: goes back.
    5. The clock and date.
    6. Page changes zoom in like an app opening (phone.scss), but not when motion is off.
*/
import { remember } from './remember.js';

const root = document.documentElement;
const shade = document.getElementById('ph-shade');
const framed = window.parent !== window;

if (shade && !framed) {
  const openers = [...document.querySelectorAll('[data-shade-open]')];
  const setExpanded = on => openers.forEach(b => b.setAttribute('aria-expanded', on));

  /* ---------- 1. the shade ---------- */
  const openShade = () => {
    if (shade.open) return;
    shade.showModal();
    setExpanded(true);
  };
  const closeShade = () => { if (shade.open) shade.close(); };
  shade.addEventListener('close', () => setExpanded(false));   // covers Escape too
  openers.forEach(b => b.addEventListener('click', openShade));
  shade.querySelector('[data-shade-close]').addEventListener('click', closeShade);
  // a tap on the dim area below the shade (the dialog itself, not its contents)
  shade.addEventListener('click', e => { if (e.target === shade) closeShade(); });
  // picking anything in the shade closes it first, so the app or page it opens gets the focus
  shade.addEventListener('click', e => { if (e.target.closest('a[href], [data-open], [data-chair]')) closeShade(); }, true);

  // pull the status bar down to open; push the shade's bottom edge up to close (tapping works for both)
  const pull = (el, dir, act) => {
    let y0 = null;
    el.addEventListener('pointerdown', e => { y0 = e.clientY; });
    el.addEventListener('pointermove', e => {
      if (y0 === null || e.pointerType === 'mouse') return;
      if ((e.clientY - y0) * dir > 32) { y0 = null; act(); }
    });
    el.addEventListener('pointerup', () => { y0 = null; });
    el.addEventListener('pointercancel', () => { y0 = null; });
  };
  pull(document.querySelector('.ph-top'), 1, openShade);
  pull(shade.querySelector('[data-shade-close]'), -1, closeShade);

  /* ---------- 2. search ---------- */
  const form = shade.querySelector('[data-ph-search]');
  const input = form.querySelector('input');
  const found = form.querySelector('[data-ph-found]');
  const count = form.querySelector('[data-ph-count]');
  const menu = shade.querySelector('[data-ph-menu]');
  const items = [...found.children];
  const clean = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  let wait;
  input.addEventListener('input', () => {
    const words = clean(input.value).split(' ').filter(Boolean);
    let n = 0;
    for (const li of items) {
      li.hidden = !words.length || !words.every(w => li.dataset.words.includes(w));
      if (!li.hidden) n++;
    }
    found.hidden = !n;
    menu.hidden = words.length > 0;
    // say how many, after a short pause so screen readers aren't talked over while typing
    clearTimeout(wait);
    wait = setTimeout(() => { count.textContent = !words.length ? '' : n ? `${n} found.` : count.dataset.none; }, 400);
  });
  // Enter goes to the first match
  form.addEventListener('submit', e => {
    e.preventDefault();
    found.querySelector('li:not([hidden]) a')?.click();
  });
  shade.addEventListener('close', () => { input.value = ''; input.dispatchEvent(new Event('input')); });

  /* ---------- 3. quick settings ---------- */
  // on the home screen, the laptop taskbar switches (#calm, #memory) do the real work, so both stay in step
  const motion = shade.querySelector('[data-ph-motion]');
  const keep = shade.querySelector('[data-ph-remember]');
  const deskMotion = document.getElementById('calm');
  const deskKeep = document.getElementById('memory');
  const draw = () => {
    motion.setAttribute('aria-checked', !root.classList.contains('calm'));
    keep.setAttribute('aria-checked', remember.answer() === 'yes');
  };
  motion.addEventListener('click', () => {
    if (deskMotion) deskMotion.click();
    else {
      const calm = !root.classList.contains('calm');
      root.classList.toggle('calm', calm);
      remember.set('calm', calm);
    }
    draw();
  });
  keep.addEventListener('click', () => {
    if (deskKeep) deskKeep.click();
    else if (remember.answer() === 'yes') remember.decline(); else remember.agree();
    draw();
  });
  shade.addEventListener('toggle', draw);
  draw();

  /* ---------- 4. back ---------- */
  const home = !!document.getElementById('desk');
  const cameFromHere = document.referrer.startsWith(location.origin);
  document.querySelector('[data-ph-back]')?.addEventListener('click', () => {
    if (home) {
      // an app is open: the browser's back closes it (spiteos.js). Nothing open: leave, like any back button.
      if (history.state?.spiteApp || cameFromHere) history.back();
    } else if (cameFromHere && history.length > 1) history.back();
    else location.href = '/';
  });
  // on the home screen with no app open and nowhere on this site to go back to, Back is greyed out
  const backB = document.querySelector('[data-ph-back]');
  const drawBack = open => { if (home && backB) backB.setAttribute('aria-disabled', !(open || cameFromHere)); };
  window.addEventListener('spite:apps', e => drawBack(e.detail));
  drawBack(0);
  // Home on the home screen closes every app instead of reloading
  document.querySelector('[data-ph-home]')?.addEventListener('click', e => {
    if (!home || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('spite:home'));
  });

  /* ---------- 5. clock and date ---------- */
  const clock = document.querySelector('[data-ph-clock]');
  const time = shade.querySelector('[data-ph-time]');
  const date = shade.querySelector('[data-ph-date]');
  const tick = () => {
    const now = new Date();
    clock.textContent = time.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    date.textContent = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  };
  tick();
  setInterval(tick, 20000);

  /* ---------- 6. no zoom between pages when motion is off ---------- */
  const still = e => {
    if (!e.viewTransition) return;
    // a skipped or interrupted zoom isn't an error worth reporting
    e.viewTransition.ready.catch(() => {});
    e.viewTransition.finished.catch(() => {});
    if (root.classList.contains('calm')) e.viewTransition.skipTransition();
  };
  window.addEventListener('pageswap', still);
  window.addEventListener('pagereveal', still);
}
