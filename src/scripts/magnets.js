/*
  The magnet engine: a fridge door you stick magnets on, move around, and take off again.
  Magnetivism uses it (src/scripts/magnetivism.js); Spite Poetry can too.
  It only knows how magnets move. What a magnet says, and what happens after a move, come from whoever uses it.

  Three ways to move a magnet, all doing the same thing:
    mouse  : drag a magnet anywhere on the door (or drag it off the door to put it back)
    finger : drag by its round pin (the rest of the magnet scrolls the page like normal)
    keys   : Enter or Space on the pin picks it up, the arrow keys move it, Enter, Space or Escape sets it down,
             Delete or Backspace puts it back in its tray
  The visible buttons under the fridge (Move earlier, Move later, Swap, Back to its tray) do the same for anyone.
*/
import { calm } from './bridge.js';

/*
  makeDoor({ door, fill, label, onChange, onPick, isOffDoor })
    door      the <ol> that is the fridge door
    fill      fill(span, item): puts the magnet's words (and any blanks) into its <span class="words">
    label     label(item): a plain-words name for the magnet, read out by screen readers
    onChange  onChange(what, item): runs after anything moves, so the letter can be rebuilt
    onPick    onPick(item or null): runs when a magnet is picked up or set down
    isOffDoor isOffDoor(x, y): true when a dragged magnet is let go somewhere that means "put it back"
*/
export function makeDoor({ door, fill, label, onChange = () => {}, onPick = () => {}, isOffDoor = () => false }) {
  let items = [];        // what's on the door, in reading order: { uid, tray, text, own, words }
  let picked = null;     // the uid of the picked-up magnet, or null
  let fresh = null;      // the uid that just arrived (gets the little snap animation)
  let nextUid = 1;

  const find = uid => items.findIndex(i => i.uid === uid);
  const get = uid => items[find(uid)];

  /* draw the door from `items`. Keeps focus on the same magnet if it had it. */
  function draw(focusUid) {
    const had = document.activeElement?.closest?.('.mag')?.dataset.uid;
    door.replaceChildren(...items.map((item, n) => {
      const li = document.createElement('li');
      li.className = 'mag on';
      li.dataset.uid = item.uid;
      li.dataset.tray = item.tray;
      li.style.setProperty('--tilt', `${tilt(item.uid)}deg`);
      if (item.uid === picked) li.classList.add('picked');
      if (item.uid === fresh && !calm()) li.classList.add('snap');
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'pin';
      pin.setAttribute('aria-pressed', String(item.uid === picked));
      pin.setAttribute('aria-label', `${label(item)}. Magnet ${n + 1} of ${items.length}. ${item.uid === picked ? 'Picked up.' : 'Press to pick up.'}`);
      const words = document.createElement('span');
      words.className = 'words';
      fill(words, item);
      li.append(pin, words);
      return li;
    }));
    fresh = null;
    const want = focusUid ?? (had ? Number(had) : null);
    if (want != null) door.querySelector(`[data-uid="${want}"] .pin`)?.focus();
  }

  /* each magnet leans a little, always the same way for the same magnet (looks hand-placed, never jumps around) */
  const tilt = uid => ((uid * 37) % 7 - 3) * 0.5;

  const changed = (what, item, focusUid) => { draw(focusUid); onChange(what, item); };

  const api = {
    items: () => items.map(i => ({ ...i })),
    get,
    picked: () => (picked == null ? null : get(picked)),

    /* replace everything on the door (Start over, Clear all, Undo) */
    set(list, what = 'set') {
      items = list.map(i => ({ ...i, uid: i.uid ?? nextUid++ }));
      picked = null;
      onPick(null);
      changed(what, null);
    },

    /* stick a magnet on: after the picked-up one if there is one, otherwise at the end */
    add(item, at) {
      const it = { ...item, uid: nextUid++ };
      const pos = at ?? (picked != null ? find(picked) + 1 : items.length);
      items.splice(pos, 0, it);
      fresh = it.uid;
      changed('add', it);
      return it;
    },

    /* move a magnet to a new place in the reading order */
    move(uid, to) {
      const from = find(uid);
      if (from < 0) return;
      to = Math.max(0, Math.min(items.length - 1, to));
      if (to === from) return;
      const [it] = items.splice(from, 1);
      items.splice(to, 0, it);
      changed('move', it, uid);
    },

    /* take a magnet off the door (back to its tray) */
    remove(uid) {
      const n = find(uid);
      if (n < 0) return;
      const [it] = items.splice(n, 1);
      if (picked === uid) { picked = null; onPick(null); }
      changed('remove', it);
      // keep the keyboard somewhere sensible: the magnet that took its place, or the one before
      const next = items[n] || items[n - 1];
      if (next) door.querySelector(`[data-uid="${next.uid}"] .pin`)?.focus();
      return it;
    },

    /* swap one magnet for another in the same spot */
    replace(uid, item) {
      const n = find(uid);
      if (n < 0) return;
      const it = { ...item, uid: nextUid++ };
      items[n] = it;
      fresh = it.uid;
      if (picked === uid) picked = it.uid;
      changed('swap', it, it.uid);
      if (picked === it.uid) onPick(it);
      return it;
    },

    /* change an own-words magnet's words without redrawing (so typing isn't interrupted) */
    setWords(uid, words) { const it = get(uid); if (it) { it.words = words; onChange('words', it); } },

    pick(uid) {
      picked = uid;
      draw(uid);
      onPick(get(uid));
    },
    drop() {
      const was = picked;
      picked = null;
      draw(was);
      onPick(null);
    },
  };

  /* ---------- keyboard: on a magnet's pin ---------- */
  door.addEventListener('click', e => {
    const pin = e.target.closest('.pin');
    if (pin) {
      const uid = Number(pin.closest('.mag').dataset.uid);
      if (dragged) return; // the click that ends a drag
      picked === uid ? api.drop() : api.pick(uid);
      return;
    }
    // a click on the words (not in a blank) also picks it up, for mouse users
    const mag = e.target.closest('.mag');
    if (mag && !e.target.closest('input, textarea, label') && !dragged) {
      const uid = Number(mag.dataset.uid);
      picked === uid ? api.drop() : api.pick(uid);
    }
  });

  door.addEventListener('keydown', e => {
    const pin = e.target.closest('.pin');
    if (!pin) return;
    const uid = Number(pin.closest('.mag').dataset.uid);
    const n = find(uid);
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); api.remove(uid); return; }
    if (picked !== uid) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); api.move(uid, n - 1); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); api.move(uid, n + 1); }
    if (e.key === 'Escape') { e.preventDefault(); api.drop(); }
  });

  /* ---------- dragging, with a mouse or a finger ---------- */
  let drag = null;       // what's being dragged right now
  let dragged = false;   // true just after a drag, so the click that ends it doesn't also pick the magnet up

  /* where in the reading order would a magnet land if let go at x, y? */
  function landingSpot(x, y, skipUid) {
    const mags = [...door.querySelectorAll('.mag')].filter(m => Number(m.dataset.uid) !== skipUid);
    for (let n = 0; n < mags.length; n++) {
      const r = mags[n].getBoundingClientRect();
      if (y < r.top) return { n, el: mags[n], side: 'before' };
      if (y <= r.bottom && x < r.left + r.width / 2) return { n, el: mags[n], side: 'before' };
    }
    return { n: mags.length, el: mags.at(-1), side: 'after' };
  }

  function overDoor(x, y) {
    const r = door.getBoundingClientRect();
    return x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20;
  }

  function startDrag(e, from, makeItem) {
    const r = from.getBoundingClientRect();
    const ghost = from.cloneNode(true);
    ghost.classList.add('ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.querySelectorAll('input, button').forEach(el => el.setAttribute('tabindex', '-1'));
    Object.assign(ghost.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` });
    document.body.append(ghost);
    from.classList.add('lifted');
    drag = { ...drag, ghost, from, makeItem, dx: e.clientX - r.left, dy: e.clientY - r.top, live: true };
    door.classList.add('dragging');
  }

  function moveDrag(e) {
    const { ghost, dx, dy } = drag;
    ghost.style.left = `${e.clientX - dx}px`;
    ghost.style.top = `${e.clientY - dy}px`;
    door.querySelectorAll('.drop-before, .drop-after').forEach(m => m.classList.remove('drop-before', 'drop-after'));
    if (overDoor(e.clientX, e.clientY)) {
      const spot = landingSpot(e.clientX, e.clientY, drag.uid);
      spot.el?.classList.add(`drop-${spot.side}`);
    }
  }

  function endDrag(e) {
    const { ghost, from, uid, makeItem } = drag;
    ghost.remove();
    from.classList.remove('lifted');
    door.classList.remove('dragging');
    door.querySelectorAll('.drop-before, .drop-after').forEach(m => m.classList.remove('drop-before', 'drop-after'));
    if (overDoor(e.clientX, e.clientY)) {
      const spot = landingSpot(e.clientX, e.clientY, uid);
      if (uid != null) api.move(uid, spot.n);
      else api.add(makeItem(), spot.n);
    } else if (uid != null && isOffDoor(e.clientX, e.clientY)) {
      api.remove(uid);
    }
    dragged = true;
    setTimeout(() => { dragged = false; }, 0);
  }

  /* a magnet on the door: mice drag it from anywhere but its blanks, fingers drag it by its pin */
  door.addEventListener('pointerdown', e => {
    const mag = e.target.closest('.mag');
    if (!mag || e.button > 0 || e.target.closest('input, textarea, label')) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.pin')) return;
    beginWatch(e, mag, { uid: Number(mag.dataset.uid) });
  });

  /* drag from somewhere else onto the door (a tray), with a mouse. Fingers tap tray magnets instead. */
  api.dragFrom = (root, selector, makeItemFor) => {
    root.addEventListener('pointerdown', e => {
      const el = e.target.closest(selector);
      if (!el || e.button > 0 || e.pointerType !== 'mouse') return;
      beginWatch(e, el, { makeItem: () => makeItemFor(el) });
    });
    // the click that ends a drag from a tray shouldn't also stick a second copy on
    root.addEventListener('click', e => { if (dragged && e.target.closest(selector)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  };

  /* wait until the pointer has moved a few pixels before it counts as a drag (so clicks stay clicks) */
  function beginWatch(e, el, info) {
    const x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
    drag = { ...info, live: false };
    const move = ev => {
      if (ev.pointerId !== id) return;
      if (!drag.live && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
        el.setPointerCapture?.(id);
        startDrag(ev, el, info.makeItem);
      }
      if (drag.live) { ev.preventDefault(); moveDrag(ev); }
    };
    const up = ev => {
      if (ev.pointerId !== id) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (drag?.live) endDrag(ev);
      drag = null;
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  return api;
}
