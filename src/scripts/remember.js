/*
  SpiteOS's memory: the visitor's own desktop settings, kept in their browser (localStorage).
  Not cookies: nothing here is ever sent to the site or anyone else.

  Nothing is saved until the visitor says yes on the "stick around?" toast (taskbar.js).
  Until then their changes only last for this visit.
    "spiteos-memory"  their answer: "yes" or "no" (a "no" is the only thing kept, so we don't keep asking)
    "spiteos"         the settings, only when the answer is "yes":
      wallpaper   the wallpaper they picked, and their make-your-own settings
      binned      which .exe files went in the Dustbin of History
      lit         whether they set the Dustbin of History on fire
      calm        Pause motion, if they changed it (otherwise their device setting decides)
      actions     which Take action boxes they ticked
      player      which episode SpiteBox was on, and how far in
*/
const KEY = 'spiteos';
const ASK = 'spiteos-memory';

// localStorage can throw (private mode, storage off): then we just don't remember
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  del: k => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

let answer = store.get(ASK);   // "yes", "no", or null (not asked yet)
let state = {};
if (answer !== 'no') { try { state = JSON.parse(store.get(KEY) || '{}') || {}; } catch { state = {}; } }

// one-time move of the older wallpaper setting into the shared memory
const old = store.get('spite-wallpaper');
if (old) { try { if (!state.wallpaper) state.wallpaper = JSON.parse(old); } catch { /* ignore */ } store.del('spite-wallpaper'); }

const save = () => { if (answer === 'yes') store.set(KEY, JSON.stringify(state)); };

export const remember = {
  get: (name, fallback = null) => state[name] ?? fallback,
  set: (name, value) => { state[name] = value; save(); },
  answer: () => answer,
  // "That's fine": save everything from this visit, and keep saving
  agree: () => { answer = 'yes'; store.set(ASK, 'yes'); save(); },
  // "Nope": wipe what's saved; this visit keeps working, it just isn't kept
  decline: () => { answer = 'no'; store.set(ASK, 'no'); store.del(KEY); },
};
