/*
  The Helpers (/helpers/): the search box and filters.
  Every listing is already on the page. This only shows the ones that fit and hides the rest,
  right here in the browser. Nothing anyone types is stored, put in the address bar, or sent anywhere.
  Without JavaScript the form stays hidden and the whole list shows, grouped by place.

  Each listing (li.helper) carries what it needs to be matched, in data- attributes (see HelperCard.astro):
    data-search  its name, what it does, its kinds of help and tags, in plain lower case
    data-cats    kinds of help        data-tags    tags        data-access  access facts (and "free")
    data-fresh   "new" or "updated"   data-scope   "all" (anywhere/online), "state" (whole state) or "city"
    data-names   city names and nicknames people might type      data-zips   ZIP codes or their first 3 digits
*/
const form = document.querySelector('[data-helpers-form]');
const status = document.querySelector('[data-helpers-status]');
const none = document.querySelector('[data-helpers-none]');
const raw = document.getElementById('helpers-data');

if (form && raw) {
  const { states } = JSON.parse(raw.textContent);
  const groups = [...document.querySelectorAll('[data-group]')];
  const cards = [...document.querySelectorAll('.helper')];
  form.hidden = false;

  // lower case, no punctuation, single spaces: "Milwaukee, WI" -> "milwaukee wi"
  const clean = s => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const list = s => (s ? s.split(/[ |]/).filter(Boolean) : []);
  const stateList = Object.entries(states).map(([code, name]) => [code, code.toLowerCase(), clean(name)]);

  /*
    Work out what place someone typed:
      "53212"         -> { zip: "53212" }
      "wisconsin"     -> { state: "WI", justState: true }
      "madison, wi"   -> { state: "WI", city: "madison" }
      "mke"           -> { city: "mke" }
  */
  function readPlace(text) {
    const q = clean(text);
    if (!q) return null;
    const digits = q.replace(/ /g, '');
    if (/^\d{3,5}$/.test(digits)) return { zip: digits };
    for (const [CODE, code, name] of stateList) {
      if (q === code || q === name) return { state: CODE, justState: true };
      for (const s of [code, name]) if (q.endsWith(' ' + s)) return { state: CODE, city: q.slice(0, -s.length - 1).trim() };
    }
    return { city: q };
  }

  const zipFits = (card, zip) => list(card.dataset.zips).some(z => zip.startsWith(z) || z.startsWith(zip));
  const stateOf = card => card.closest('[data-group]').dataset.state;

  // does this listing serve the place they typed?
  function placeFits(card, where, citiesFound) {
    if (!where || card.dataset.scope === 'all') return true;          // anywhere / online help fits everyone
    if (where.zip) return zipFits(card, where.zip);
    const st = stateOf(card);
    if (where.state && st !== where.state) return false;
    if (where.justState) return true;                                 // typed only a state: everything in it
    if (card.dataset.scope === 'state') return !!where.state || citiesFound.has(st); // statewide help comes along
    return card.dataset.names.split('|').includes(where.city);
  }

  function apply(announce = true) {
    const f = new FormData(form);
    const words = clean(f.get('h-words') || '').split(' ').filter(Boolean);
    const where = readPlace(f.get('h-place') || '');
    const cat = f.get('h-cat');
    const who = f.get('h-who');   // who it's for: youth, elders, veterans, disability (also kinds of help, in data-cats)
    const tags = f.getAll('h-tag');
    const access = f.getAll('h-access');
    const fresh = f.has('h-fresh');

    // a typed city ("mke") also brings in its state's statewide help, so find which states it's in first
    const citiesFound = new Set();
    if (where?.city && !where.state) {
      for (const c of cards) if (c.dataset.scope === 'city' && c.dataset.names.split('|').includes(where.city)) citiesFound.add(stateOf(c));
    }

    const shown = new Set();
    for (const c of cards) {
      const fits =
        words.every(w => c.dataset.search.includes(w)) &&
        (!cat || list(c.dataset.cats).includes(cat)) &&
        (!who || list(c.dataset.cats).includes(who)) &&
        tags.every(t => list(c.dataset.tags).includes(t)) &&
        access.every(a => list(c.dataset.access).includes(a)) &&
        (!fresh || c.dataset.fresh !== '') &&
        placeFits(c, where, citiesFound);
      c.hidden = !fits;
      if (fits) shown.add(c.dataset.id);
    }
    for (const g of groups) g.hidden = !g.querySelector('.helper:not([hidden])');
    none.hidden = shown.size > 0;

    if (announce) {
      const n = shown.size;
      const busy = words.length || where || cat || who || tags.length || access.length || fresh;
      const local = cards.some(c => !c.hidden && c.dataset.scope !== 'all');
      status.textContent = !busy ? `Showing all ${n} helpers.`
        : !n ? 'Nobody fits all of that yet. Try fewer filters, or your state instead of your city.'
        : where && !local ? `Nothing listed for “${f.get('h-place').trim()}” yet. ${n === 1 ? 'This one works' : `These ${n} work`} from anywhere.`
        : `${n} ${n === 1 ? 'helper fits' : 'helpers fit'}.`;
    }
  }

  // filter as people type (after a short pause) and as they tick boxes; Enter or "Show helpers" does it right away
  let wait;
  form.addEventListener('input', e => {
    clearTimeout(wait);
    wait = setTimeout(apply, e.target.type === 'checkbox' || e.target.tagName === 'SELECT' ? 0 : 450);
  });
  form.addEventListener('submit', e => { e.preventDefault(); clearTimeout(wait); apply(); });
  form.addEventListener('reset', () => setTimeout(apply, 0));

  // links like /helpers/?kind=food, ?for=veterans or ?tag=trans (from a listing's own page) start with that filter on.
  // ?kind= works for "who it's for" ids too (veterans, youth…), since those used to be in the kinds menu.
  const start = new URLSearchParams(location.search);
  const pick = (menu, value) => {
    const box = form.elements[menu];
    if (value && [...box.options].some(o => o.value === value)) { box.value = value; return true; }
    return false;
  };
  const kind = start.get('kind');
  if (!pick('h-cat', kind)) pick('h-who', kind);
  pick('h-who', start.get('for'));
  for (const t of start.getAll('tag')) {
    const box = form.querySelector(`input[name="h-tag"][value="${CSS.escape(t)}"]`);
    if (box) { box.checked = true; form.querySelector('details.more').open = true; }
  }
  apply(start.has('kind') || start.has('for') || start.has('tag'));
}
