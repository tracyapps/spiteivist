/*
  "Help near you": matches what someone types (a city, state or ZIP) against the places The Helpers serve
  (src/content/helpers/, gathered by place in src/lib/helpers-list.ts).
  The list of places is already in the page (the #near-data script tag), so the search happens right here.
  Nothing typed is stored, and nothing is sent anywhere.
*/
const form = document.querySelector('[data-near]');
const out = document.querySelector('[data-near-results]');
const raw = document.getElementById('near-data');

if (form && out && raw) {
  const { topics, places, states } = JSON.parse(raw.textContent);
  form.hidden = false;

  // lower case, no punctuation, single spaces: "Milwaukee, WI" -> "milwaukee wi"
  const clean = s => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const stateNames = Object.entries(states).map(([code, name]) => [code.toLowerCase(), clean(name), code]);

  // which state did they mean, if any? "wi", "wisconsin", or "... wi" at the end
  function stateIn(q) {
    for (const [code, name, CODE] of stateNames) {
      if (q === code || q === name || q.endsWith(' ' + code) || q.endsWith(' ' + name)) return CODE;
    }
    return null;
  }

  // a "statewide" place is a whole state (a helper whose places include "WI")
  const statewide = p => p.state && clean(p.place) === clean(states[p.state] || '');

  function find(text) {
    const q = clean(text);
    if (!q) return [];
    const digits = q.replace(/ /g, '');
    const isZip = /^\d{3,5}$/.test(digits);
    const state = isZip ? null : stateIn(q);
    const justState = state && (q === state.toLowerCase() || q === clean(states[state]));
    const hits = new Set();

    for (const p of places) {
      if (isZip) {
        if (p.zips.some(z => digits.startsWith(z) || z.startsWith(digits))) hits.add(p);
        continue;
      }
      const names = [p.place, ...p.names].map(clean);
      if (names.some(n => q === n || q.startsWith(n + ' '))) hits.add(p);      // the city (or its other names)
      else if (justState && p.state === state) hits.add(p);                    // typed only a state: everything in it
      else if (state && p.state === state && statewide(p)) hits.add(p);        // "Somewhere, WI": at least the statewide help
    }
    // a city or ZIP match brings in its state's statewide help too
    for (const p of [...hits]) for (const s of places) if (s.state === p.state && statewide(s)) hits.add(s);
    // cities first, statewide last
    return [...hits].sort((a, b) => statewide(a) - statewide(b));
  }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  // one helper: its name (linked to its website when it has one), what it does, and a number to call
  function link(r) {
    const li = el('li');
    if (r.url) {
      const a = el('a', null, r.name);
      a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
      a.append(el('span', 'sr', ' (opens in a new tab)'));
      li.append(a);
    } else li.append(el('b', null, r.name));
    li.append(el('span', null, r.note));
    if (r.phone) {
      const call = el('a', null, `Call ${r.phone}`);
      call.href = `tel:${r.phone.replace(/[^\d+]/g, '')}`;
      const line = el('span'); line.append(call); li.append(line);
    }
    return li;
  }

  function show(text) {
    out.replaceChildren();
    const found = find(text);
    if (!found.length) {
      const p = el('p', 'near-none', `We don't have anything listed for “${text.trim()}” yet. Try your state, or use the help below that works anywhere.`);
      out.append(p);
      return;
    }
    for (const place of found) {
      const fits = place.resources.filter(r => r.topics.some(t => topics.includes(t)));
      const rest = place.resources.filter(r => !fits.includes(r));
      const box = el('div', 'near-place');
      box.append(el('h3', null, place.state && !statewide(place) ? `${place.place}, ${place.state}` : place.place));
      if (fits.length) { const ul = el('ul', 'help-list'); fits.forEach(r => ul.append(link(r))); box.append(ul); }
      else box.append(el('p', 'near-none', 'Nothing on this topic listed here yet.'));
      if (rest.length) {
        box.append(el('p', 'near-also', 'More help there:'));
        const ul = el('ul', 'help-list also'); rest.forEach(r => ul.append(link(r))); box.append(ul);
      }
      out.append(box);
    }
  }

  form.addEventListener('submit', e => { e.preventDefault(); show(form.elements['near-place'].value); });
}
