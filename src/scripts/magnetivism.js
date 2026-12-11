/*
  Magnetivism (/magnetivism/): the fridge, the letter, who it goes to, and the ways to send it.
  Moving magnets is src/scripts/magnets.js. The words all come from src/data/magnets.yaml and src/content/issues/.
  Nothing here stores or sends anything. The letter only leaves when someone copies it or presses a send button,
  and then it goes to their own email app, their clipboard, or their phone's Messages.
*/
import { makeDoor } from './magnets.js';

const $ = id => document.getElementById(id);
const data = JSON.parse($('mv-data').textContent);
const trayOf = id => data.trays.find(t => t.id === id);
const blankLabel = name => data.blankLabels[name] || name.replace(/-/g, ' ');

// everything that's been typed into a blank, by name: { city: 'Milwaukee', name: 'Tee' }
const blanks = {};
let issue = null;          // the picked issue (from src/content/issues/), or null for "My own thing"
let handEdited = false;    // true once someone types in the letter box themselves
let undo = null;           // what the door looked like before Start over, Clear all, Swap or Back to its tray
const autoFilled = {};     // blanks the picked issue filled in by itself (so switching issues can change them back)

document.querySelectorAll('[data-needs-js]').forEach(el => { el.hidden = false; });

/* ---------- saying things out loud (for screen readers) ---------- */
const sayBox = $('mv-say');
const say = text => { sayBox.textContent = ''; setTimeout(() => { sayBox.textContent = text; }, 60); };

/* ---------- magnet words ---------- */
// split "I live in {city} and I vote." into words and blanks
const parts = text => text.split(/(\{[a-z-]+\})/).filter(Boolean).map(p => (p.startsWith('{') ? { blank: p.slice(1, -1) } : { words: p }));

// the text of a magnet with its blanks filled in (or "[your city]" while still empty)
const filled = item => (item.own
  ? (item.words || '').trim()
  : parts(item.text).map(p => (p.words ?? (blanks[p.blank]?.trim() || `[${blankLabel(p.blank)}]`))).join(''));

// what a screen reader hears for a magnet
const label = item => (item.own
  ? `Your own words: ${item.words?.trim() || 'empty'}`
  : parts(item.text).map(p => p.words ?? (blanks[p.blank]?.trim() || `blank, ${blankLabel(p.blank)}`)).join(''));

// put a magnet's words on the door, with a little text box for each blank
function fill(span, item) {
  if (item.own) {
    const lab = document.createElement('label');
    lab.className = 'blank own';
    lab.innerHTML = '<span class="sr">Your own words</span>';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = item.words || '';
    input.placeholder = 'your own words';
    input.dataset.own = item.uid;
    lab.append(input);
    span.append(lab);
    return;
  }
  for (const p of parts(item.text)) {
    if (p.words) { span.append(p.words); continue; }
    const lab = document.createElement('label');
    lab.className = 'blank';
    lab.innerHTML = `<span class="sr">${blankLabel(p.blank)}</span>`;
    const input = document.createElement('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.value = blanks[p.blank] || '';
    input.placeholder = blankLabel(p.blank);
    input.dataset.blank = p.blank;
    lab.append(input);
    span.append(lab);
  }
}

/* ---------- the door ---------- */
const trayArea = $('mv-trays');
const door = makeDoor({
  door: $('mv-door'),
  fill,
  label,
  onChange: (what, item) => {
    $('mv-door-empty').hidden = door.items().length > 0;
    rebuild();
    const n = door.items().length;
    const count = `${n} magnet${n === 1 ? '' : 's'} on the fridge.`;
    if (what === 'add') say(`Stuck on: “${label(item)}”. ${count}`);
    if (what === 'move') {
      const list = door.items(), at = list.findIndex(i => i.uid === item.uid);
      say(at === 0 ? 'Moved to the start.' : `Moved after “${label(list[at - 1])}”.`);
    }
    if (what === 'remove') say(`Back in the ${trayOf(item.tray).label} tray: “${label(item)}”. ${count}`);
    if (what === 'swap') say(`Swapped in: “${label(item)}”.`);
  },
  onPick: showPicked,
  // let go of a dragged magnet over the trays and it goes back
  isOffDoor: (x, y) => { const r = trayArea.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; },
});

/* typing in a blank fills every blank with the same name, and the letter */
document.addEventListener('input', e => {
  const b = e.target.dataset?.blank;
  if (b) {
    blanks[b] = e.target.value;
    document.querySelectorAll(`[data-blank="${b}"]`).forEach(i => { if (i !== e.target) i.value = e.target.value; });
    rebuild();
  }
  if (e.target.dataset?.own) door.setWords(Number(e.target.dataset.own), e.target.value);
});

/* ---------- trays ---------- */
const issueTrays = ['issue', 'ask', 'story'];

// the issue's own magnets go at the top of The issue, The ask and My story trays
function drawTrays() {
  for (const id of issueTrays) {
    const list = document.querySelector(`.tray[data-tray="${id}"] .tray-list`);
    const own = issue ? (issue[id] || []) : [];
    const all = [...own.map(text => ({ text, mine: true })), ...trayOf(id).magnets.map(text => ({ text }))];
    list.replaceChildren(...all.map(m => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `mag${m.mine ? ' from-issue' : ''}`;
      b.dataset.tray = id;
      b.dataset.text = m.text;
      b.innerHTML = '<span class="words"></span>';
      b.firstChild.textContent = m.text.replace(/\{[a-z-]+\}/g, '___');
      li.append(b);
      return li;
    }));
    list.closest('.tray').querySelector('.count').textContent = all.length;
  }
}

// where a new magnet goes: right after the picked-up one, or else in its tray's part of the letter
// (a Turn it up magnet lands before the Goodbye, not after it). Nobody has to tidy up.
function spotFor(tray) {
  if (door.picked()) return undefined;
  const order = data.trays.map(t => t.id);
  const items = door.items();
  const n = items.findIndex(i => order.indexOf(i.tray) > order.indexOf(tray));
  return n < 0 ? items.length : n;
}

trayArea.addEventListener('click', e => {
  const mag = e.target.closest('button.mag');
  if (mag) { door.add({ tray: mag.dataset.tray, text: mag.dataset.text }, spotFor(mag.dataset.tray)); return; }
  const ownBtn = e.target.closest('[data-own]');
  if (ownBtn && ownBtn.classList.contains('own-btn')) {
    const it = door.add({ tray: ownBtn.dataset.own, own: true, words: '' }, spotFor(ownBtn.dataset.own));
    document.querySelector(`[data-own="${it.uid}"]`)?.focus();
  }
});
door.dragFrom(trayArea, 'button.mag', el => ({ tray: el.dataset.tray, text: el.dataset.text }));

/* ---------- the starter letter ---------- */
// one magnet from a few trays, so nobody starts at a blank fridge. With an issue picked, its own magnets go in.
function starterItems() {
  return data.starter.map(([tray, n]) => {
    if (issue && tray === 'issue') return { tray, text: issue.issue[0] };
    if (issue && tray === 'ask') return { tray, text: issue.ask[0] };
    return { tray, text: trayOf(tray).magnets[n] };
  });
}

/* ---------- Start over, Clear all, Undo ---------- */
const undoBtn = $('mv-undo');
function keepForUndo(what) { undo = door.items(); undoBtn.hidden = false; undoBtn.textContent = `Undo ${what}`; }
$('mv-start-over').addEventListener('click', () => {
  keepForUndo('start over');
  door.set(starterItems(), 'start');
  say('Started over with the starter letter. Undo is next to Clear all.');
});
$('mv-clear').addEventListener('click', () => {
  keepForUndo('clear');
  door.set([], 'clear');
  say('Every magnet is back in its tray. The fridge is clear. Undo is next to Clear all.');
});
undoBtn.addEventListener('click', () => {
  if (!undo) return;
  door.set(undo, 'undo');
  undo = null;
  undoBtn.hidden = true;
  say('Undone. The fridge is back how it was.');
  $('mv-start-over').focus();
});

/* ---------- the picked-up magnet's buttons ---------- */
const bar = $('mv-picked'), swapBox = $('mv-swap'), swapBtn = bar.querySelector('[data-act="swap"]');
function showPicked(item) {
  bar.hidden = !item;
  closeSwap();
  if (!item) return;
  $('mv-picked-what').textContent = `Picked up: ${label(item)}`;
  swapBtn.hidden = !!item.own;
}
function closeSwap() { swapBox.hidden = true; swapBtn.setAttribute('aria-expanded', 'false'); }

bar.addEventListener('click', e => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  const item = door.picked();
  if (!act || !item) return;
  const at = door.items().findIndex(i => i.uid === item.uid);
  if (act === 'earlier') door.move(item.uid, at - 1);
  if (act === 'later') door.move(item.uid, at + 1);
  if (act === 'back') { keepForUndo('back to tray'); door.remove(item.uid); }
  if (act === 'drop') door.drop();
  if (act === 'swap') {
    if (!swapBox.hidden) { closeSwap(); return; }
    const options = [...document.querySelectorAll(`.tray[data-tray="${item.tray}"] button.mag`)]
      .map(b => b.dataset.text).filter(t => t !== item.text);
    swapBox.querySelector('ul').replaceChildren(...options.map(text => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mag';
      b.dataset.swap = text;
      b.textContent = text.replace(/\{[a-z-]+\}/g, '___');
      li.append(b);
      return li;
    }));
    swapBox.hidden = false;
    swapBtn.setAttribute('aria-expanded', 'true');
    swapBox.querySelector('button')?.focus();
  }
});
swapBox.addEventListener('click', e => {
  const b = e.target.closest('[data-swap]');
  const item = door.picked();
  if (!b || !item) return;
  keepForUndo('swap');
  door.replace(item.uid, { tray: item.tray, text: b.dataset.swap });
  closeSwap();
});
bar.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); if (!swapBox.hidden) { closeSwap(); swapBtn.focus(); } else door.drop(); }
});

/* ---------- the letter ---------- */
const box = $('mv-text');
// own-line trays (Hello, Goodbye) get a line to themselves; everything else flows together as the body
function compose() {
  const paras = [];
  let body = [];
  const flush = () => { if (body.length) paras.push(body.join(' ')); body = []; };
  for (const item of door.items()) {
    const text = filled(item);
    if (!text) continue;
    if (trayOf(item.tray)?.own_line) { flush(); paras.push(text); } else body.push(text);
  }
  flush();
  return paras.join('\n\n');
}
const letter = () => box.value;

function rebuild() {
  if (!handEdited) box.value = compose();
  // which blanks on the fridge are still empty
  const empty = new Set();
  for (const item of door.items()) if (!item.own) parts(item.text).forEach(p => { if (p.blank && !blanks[p.blank]?.trim()) empty.add(blankLabel(p.blank)); });
  const left = $('mv-blanks');
  left.hidden = empty.size === 0;
  left.textContent = empty.size ? `Still blank: ${[...empty].join(', ')}. Fill them in on the fridge, or edit the letter here.` : '';
  drawScript();
  if (door.picked()) $('mv-picked-what').textContent = `Picked up: ${label(door.picked())}`;
}
box.addEventListener('input', () => { handEdited = true; $('mv-hand').hidden = false; });
$('mv-rebuild').addEventListener('click', () => { handEdited = false; $('mv-hand').hidden = true; rebuild(); say('The letter is rebuilt from the fridge.'); });

/* copying: to the clipboard, or if the browser says no, select the letter so people can copy it themselves */
async function copyLetter(done = 'Letter copied.') {
  try { await navigator.clipboard.writeText(letter()); say(done); return true; } catch {
    box.focus(); box.select();
    say("Couldn't copy it. The letter is selected: copy it yourself, with your menu or keyboard.");
    return false;
  }
}
$('mv-copy').addEventListener('click', () => copyLetter('Letter copied. Go paste it somewhere powerful.'));
// links that copy the letter on their way out (Resistbot, contact forms): the link still opens as normal
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-copy-letter]');
  if (a) copyLetter(a.dataset.copyLetter || 'Letter copied. Paste it when they ask what you want to say.');
});

/* email: opens the visitor's own email app with the letter filled in, no address (they add one) */
$('mv-mailto').addEventListener('click', e => {
  const subject = issue ? `From a constituent: ${issue.short}` : 'From a constituent';
  e.currentTarget.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(letter())}`;
});

/* ---------- the phone script ---------- */
// built from the fridge's Who I am, The issue and The ask magnets, wrapped in the lines from magnets.yaml
function drawScript() {
  const fillLine = text => parts(text).map(p => p.words ?? (p.blank === 'topic'
    ? (issue?.short || blanks.issue?.trim() || 'this')
    : (blanks[p.blank]?.trim() || `[${blankLabel(p.blank)}]`))).join('');
  const middle = door.items().filter(i => ['who', 'issue', 'ask'].includes(i.tray)).map(filled).filter(Boolean).join(' ');
  const start = `${fillLine(data.script.open)} ${fillLine(data.script.topic)} ${middle}`.trim();
  $('mv-script-call').textContent = `${start} ${fillLine(data.script.callClose)}`;
  $('mv-script-vm').textContent = `${start} ${fillLine(data.script.voicemailClose)}`;
}

/* ---------- who it's going to ---------- */
let congress = null;
const ordinal = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
const titleOf = m => (m.chamber === 'senate' ? `Senator ${m.name}` : `Representative ${m.name}`);

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) (k === 'class' ? (e.className = v) : e.setAttribute(k, v));
  e.append(...kids.filter(k => k != null));
  return e;
}

function card(m) {
  const where = m.chamber === 'senate'
    ? `Senator for ${data.states[m.state]}`
    : `Representative for ${m.district ? `${data.states[m.state]}'s ${ordinal(m.district)} district` : `all of ${data.states[m.state]}`}`;
  const isForm = m.form && m.form !== m.site;
  const offices = (m.offices || []).filter(o => o.phone);
  return el('article', { class: 'official' },
    el('h3', {}, m.name),
    el('p', { class: 'role' }, `${where} · ${m.party}`),
    el('p', {}, el('button', { type: 'button', class: 'btn small', 'data-write': titleOf(m) }, `Write to ${m.chamber === 'senate' ? 'Senator' : 'Rep.'} ${m.name.split(' ').at(-1)}`)),
    m.form ? el('p', {}, el('a', { href: m.form, target: '_blank', rel: 'noopener', 'data-copy-letter': 'Letter copied. Paste it into their form.' },
      isForm ? 'Copy and open their contact form' : 'Copy and open their website (look for Contact)',
      el('span', { class: 'where' }, ` (${host(m.form)}, opens a new tab)`))) : null,
    m.phone ? el('p', {}, 'Washington office: ', el('a', { href: `tel:+1${m.phone.replace(/\D/g, '')}` }, m.phone)) : null,
    offices.length ? el('details', { class: 'home-offices' },
      el('summary', {}, `Offices back home (${offices.length})`),
      el('ul', {}, ...offices.map(o => el('li', {}, `${o.city}: `, el('a', { href: `tel:+1${o.phone.replace(/\D/g, '')}` }, o.phone))))) : null,
  );
}

async function showState(code) {
  const out = $('mv-officials');
  if (!code) { out.replaceChildren(); return; }
  if (!congress) {
    out.replaceChildren(el('p', {}, 'Getting the list…'));
    try { congress = (await (await fetch('/magnetivism/congress.json')).json()).members; } catch {
      out.replaceChildren(el('p', {}, "Couldn't load the list of who's in Congress. Try again in a minute."));
      return;
    }
  }
  const here = congress.filter(m => m.state === code);
  const sens = here.filter(m => m.chamber === 'senate');
  const reps = here.filter(m => m.chamber === 'house');
  const kids = [];
  if (sens.length) kids.push(el('h3', { class: 'group' }, 'Your senators'), el('div', { class: 'cards' }, ...sens.map(card)));
  if (reps.length === 1) {
    kids.push(el('h3', { class: 'group' }, 'Your representative'), el('div', { class: 'cards' }, card(reps[0])));
  } else if (reps.length) {
    const pick = el('select', { id: 'mv-rep' }, el('option', { value: '' }, 'Pick your district'),
      ...reps.map(m => el('option', { value: m.id }, `District ${m.district}: ${m.name}`)));
    const repCard = el('div', { class: 'cards', id: 'mv-rep-card' });
    pick.addEventListener('change', () => { const m = reps.find(r => r.id === pick.value); repCard.replaceChildren(...(m ? [card(m)] : [])); });
    kids.push(el('h3', { class: 'group' }, 'Your representative'),
      el('div', { class: 'field' }, el('label', { for: 'mv-rep' }, `${data.states[code]} has ${reps.length} House districts. Which one is yours?`), pick),
      repCard);
  }
  if (code === 'DC') kids.push(el('p', { class: 'small' }, "DC has no senators, and its delegate can't vote on final bills. 700,000 people, taxed without a vote. Statehood now."));
  out.replaceChildren(...kids);
}
$('mv-state').addEventListener('change', e => showState(e.target.value));

// "Write to them" fills every {official} blank
document.addEventListener('click', e => {
  const b = e.target.closest('[data-write]');
  if (!b) return;
  blanks.official = b.dataset.write;
  document.querySelectorAll('[data-blank="official"]').forEach(i => { i.value = b.dataset.write; });
  rebuild();
  say(`Writing to ${b.dataset.write}. Their name is in the letter.`);
});

/* ---------- what it's about ---------- */
const issuePick = $('mv-issue');
function setIssue(id, { fresh = false } = {}) {
  issue = data.issues.find(i => i.id === id) || null;
  issuePick.value = issue ? issue.id : '';
  document.querySelectorAll('#mv-issue-note [data-when]').forEach(n => { n.hidden = (n.dataset.when === 'issue') !== !!issue; });
  const read = document.querySelector('#mv-issue-note [data-when="issue"]');
  if (issue) read.href = `/issues/${issue.id}/`;
  // the issue's words fill the {issue} and {bill} blanks, unless someone typed their own there
  for (const [blank, value] of [['issue', issue?.short], ['bill', issue?.bill]]) {
    const ours = !blanks[blank]?.trim() || blanks[blank] === autoFilled[blank];
    if (!ours) continue;
    blanks[blank] = value || '';
    autoFilled[blank] = value || '';
  }
  drawTrays();
  if (fresh) { door.set(starterItems(), 'start'); return; }
  // swap the old issue's magnets on the fridge for the new one's (your own words stay put)
  const mine = new Set(['issue', 'ask']);
  const items = door.items();
  const first = items.findIndex(i => mine.has(i.tray) && !i.own);
  const kept = items.filter(i => !(mine.has(i.tray) && !i.own));
  const at = first < 0 ? kept.length : Math.min(first, kept.length);
  const add = starterItems().filter(i => mine.has(i.tray));
  kept.splice(at, 0, ...add);
  door.set(kept, 'issue');
  const url = new URL(location.href);
  issue ? url.searchParams.set('issue', issue.id) : url.searchParams.delete('issue');
  history.replaceState(history.state, '', url);
  say(issue ? `Now about: ${issue.title}. Its magnets are on the fridge and at the top of the trays.` : 'Now about your own thing. Fill in the blanks.');
}
issuePick.addEventListener('change', () => setIssue(issuePick.value));

/* ---------- start ---------- */
setIssue(new URLSearchParams(location.search).get('issue') || '', { fresh: true });
