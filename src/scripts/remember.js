/*
  SpiteOS's memory: the visitor's own desktop settings, kept in their browser (localStorage).
  Not cookies: nothing here is ever sent to the site or anyone else.

  What's remembered (all under one key, "spiteos"):
    wallpaper   the wallpaper they picked, and their make-your-own settings
    binned      which .exe files went in the Dustbin of History
    calm        Pause motion, if they pressed it (otherwise their device setting decides)
    actions     which Take action boxes they ticked
    player      which episode SpiteBox was on, and how far in

  The "Forget my desktop" button (data-forget) wipes all of it.
*/
const KEY = 'spiteos';
let forgotten = false; // after Forget, stop saving so nothing sneaks back in while the page reloads

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
};
const write = data => {
  if (forgotten) return;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode or storage full: just don't remember */ }
};

export const remember = {
  get: (name, fallback = null) => read()[name] ?? fallback,
  set: (name, value) => { const d = read(); d[name] = value; write(d); },
  forget: () => {
    forgotten = true;
    try { localStorage.removeItem(KEY); localStorage.removeItem('spite-wallpaper'); } catch { /* nothing to forget */ }
  },
};

// one-time move of the older wallpaper setting into the shared memory
try {
  const old = localStorage.getItem('spite-wallpaper');
  if (old) { if (!remember.get('wallpaper')) remember.set('wallpaper', JSON.parse(old)); localStorage.removeItem('spite-wallpaper'); }
} catch { /* ignore */ }

document.addEventListener('click', e => {
  if (!e.target.closest('[data-forget]')) return;
  remember.forget();
  location.replace(location.pathname);
});
