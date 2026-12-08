/*
  The Helpers dashboard (/admin/): fills the dashboard pages in with what's in your inbox.
  Everything private comes from /api/admin/ (worker/admin.js), which checks your Cloudflare Access sign-in first.
  The words and choices live in the .astro pages and src/data/helpers.yaml. This file only copies data into them,
  using the <template>s on each page, and sends the listing form.

  Which page this is comes from <main data-admin="..."> (see src/components/admin/AdminShell.astro):
    inbox     /admin/                   the list of suggestions and reports
    item      /admin/item/?id=12        one of them, with the listing form for a suggestion
    listing   /admin/listing/?id=wheap  edit a listing (no id: add a new one yourself)
    log       /admin/log/               who did what
*/
const main = document.querySelector('[data-admin]');
const page = main?.dataset.admin;
const status = document.getElementById('a-status');
const params = new URLSearchParams(location.search);
const $ = (sel, root = document) => root.querySelector(sel);
const say = words => { if (status) status.textContent = words; };

/* ---------- small helpers ---------- */

// ask the Worker for something. If you're not signed in, show the Locked box and stop there.
async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(`/api/admin/${path}`, { credentials: 'same-origin', ...options });
  } catch {
    // when your Access sign-in runs out, Access answers with a sign-in page the browser won't hand over
    say('Couldn\'t reach the dashboard. Your sign-in may have run out: reload the page to sign in again.');
    throw new Error('offline');
  }
  const out = await res.json().catch(() => ({ ok: false, error: `The server said ${res.status}.` }));
  if (out.error === 'locked') {
    $('#a-locked').hidden = false;
    $('#a-locked-why').textContent = out.why;
    say('');
    throw new Error('locked');
  }
  if (out.who) $('#a-who').textContent = `Signed in as ${out.who}`;
  return out;
}

// copy a <template> and get at its [data-f="..."] spots
function stamp(id) {
  const node = document.getElementById(id).content.firstElementChild.cloneNode(true);
  return { node, f: name => node.querySelector(`[data-f="${name}"]`) };
}

// the database's times are UTC ("2026-12-08 07:41:37"); show them in your own time
const when = t => (t ? new Date(t.replace(' ', 'T') + 'Z').toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '');
const cut = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');

// the label a choice has in the listing form, like "categories", "food" -> "Food"
const label = (name, value) => $(`#editor input[name="${name}"][value="${CSS.escape(value)}"]`)?.closest('label').textContent.trim() || value;

const mailto = (to, subject, body = '') =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;

/* ---------- the listing form ---------- */

// turn what someone typed as a place into what the site understands: "Wisconsin" -> "WI", "anywhere in the US" -> "everywhere"
function tidyPlace(p, states) {
  const t = p.trim();
  const byName = name => Object.keys(states).find(code => states[code].toLowerCase() === name.trim().toLowerCase());
  if (/^(anywhere|everywhere|nation ?wide|all over|the us|us|usa|united states)\b/i.test(t)) return 'everywhere';
  if (/^(online|by phone|virtual|remote)\b/i.test(t)) return 'online';
  if (states[t.toUpperCase()]) return t.toUpperCase();
  if (byName(t)) return byName(t);
  const m = t.match(/^(.+),\s*(.+)$/);
  if (m) {
    const code = states[m[2].trim().toUpperCase()] ? m[2].trim().toUpperCase() : byName(m[2]);
    if (code) return `${m[1].trim()}, ${code}`;
  }
  return t; // the Worker will say if it still doesn't fit
}

function fillEditor(d, { editing = '', inboxId = '', suggestedTags = [] } = {}) {
  const form = $('#editor');
  form.classList.toggle('is-edit', !!editing);
  form.elements.editing.value = editing;
  form.elements.inbox_id.value = inboxId;
  for (const name of ['name', 'url', 'phone', 'text', 'what', 'hours', 'address']) form.elements[name].value = d[name] || '';
  form.elements.languages.value = [].concat(d.languages || []).join(', ');
  form.elements.places.value = (d.places || []).join('\n');
  for (const name of ['categories', 'tags', 'access']) {
    for (const box of form.querySelectorAll(`input[name="${name}"]`)) box.checked = (d[name] || []).includes(box.value);
  }
  for (const radio of form.querySelectorAll('input[name="cost"]')) radio.checked = radio.value === (d.cost || '');
  // tags someone suggested are pointed out, not ticked: each tag is a promise, so you tick it once you've checked
  for (const tag of form.querySelectorAll('[data-tag]')) $('.a-suggested', tag).hidden = !suggestedTags.includes(tag.dataset.tag);
  // marks already on the listing, each with a "take off" box
  const list = $('#marks-now');
  list.replaceChildren();
  (d.marks || []).forEach((m, i) => {
    const { node, f } = stamp('mark-row');
    $('input', node).value = String(i);
    f('kind').textContent = $(`#e-mark-kind option[value="${CSS.escape(m.kind)}"]`)?.textContent || m.kind;
    f('text').textContent = m.text;
    f('source').href = m.source;
    list.append(node);
  });
  $('#e-go').textContent = editing ? 'Save changes' : 'Publish';
}

// Publish: send the form, then show what's wrong, or the "Published" box with the thank-you
function sendEditor() {
  const form = $('#editor');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const go = $('#e-go');
    const editing = !!form.elements.editing.value;
    go.disabled = true;
    say(editing ? 'Saving…' : 'Publishing…');
    let out;
    try {
      out = await api('publish', { method: 'POST', body: new FormData(form) });
    } catch {
      go.disabled = false;
      return;
    }
    go.disabled = false;
    const box = $('#problems');
    if (!out.ok) {
      $('ul', box).replaceChildren(...(out.problems || [out.error]).map(p => Object.assign(document.createElement('li'), { textContent: p })));
      box.hidden = false;
      box.focus();
      say(editing ? 'Not saved yet.' : 'Not published yet.');
      return;
    }
    box.hidden = true;
    form.hidden = true;
    for (const el of document.querySelectorAll('#item, #publish > h2, #publish > p, #from')) el.hidden = true;
    const done = $('#done');
    $('#done-h').textContent = editing ? 'Saved.' : 'Published.';
    $('#done-page').href = out.page;
    $('#done-page').textContent = `spiteivist.com${out.page}`;
    if (out.thanks) {
      $('#thanks').hidden = false;
      $('#thanks-sent').hidden = !out.thanks.sent;
      $('#thanks-ask').hidden = !!out.thanks.sent;
      if (!out.thanks.sent) {
        $('#thanks-mail').href = mailto(out.thanks.to, out.thanks.subject, out.thanks.body);
        $('#thanks-ask input[name="id"]').value = form.elements.inbox_id.value;
      }
    }
    done.hidden = false;
    done.focus();
    say(editing ? 'Saved. It\'ll be live in a couple of minutes.' : 'Published. It\'ll be live in a couple of minutes.');
  });
}

/* ---------- the pages ---------- */

async function inbox() {
  const which = ['open', 'done', 'rejected', 'spam'].includes(params.get('status')) ? params.get('status') : 'open';
  for (const tab of document.querySelectorAll('.a-tabs a')) {
    if (tab.dataset.status === which) tab.setAttribute('aria-current', 'page');
  }
  say('Loading…');
  const out = await api(`inbox?status=${which}`);
  if (!out.ok) return say(out.error);
  for (const c of document.querySelectorAll('[data-count]')) {
    const n = out.counts[c.dataset.count] || 0;
    c.textContent = n ? `(${n})` : '';
  }
  const list = $('#inbox');
  for (const it of out.items) {
    const { node, f } = stamp('inbox-row');
    f('kind').textContent = it.kind === 'new' ? 'New helper' : `Report: ${it.reason_label}`;
    f('urgent').hidden = !it.urgent;
    if (it.urgent) node.classList.add('is-urgent');
    f('link').textContent = it.data.name || it.helper;
    f('link').href = `/admin/item/?id=${it.id}`;
    f('when').textContent = when(it.created_at);
    f('email').textContent = it.has_email ? (it.notify ? '· wants a thank-you' : '· left an email') : '';
    f('snip').textContent = cut(it.kind === 'new' ? it.data.what : it.data.details, 220);
    list.append(node);
  }
  $('#inbox-empty').hidden = out.items.length > 0;
  const tabName = $(`.a-tabs a[data-status="${which}"]`).firstChild.textContent.trim();
  say(`${out.items.length} in ${tabName}.`);
}

async function item() {
  const id = Number(params.get('id'));
  if (!id) return say('Which one? Open it from the inbox.');
  say('Loading…');
  const out = await api(`item?id=${id}`);
  if (!out.ok) return say(out.error);
  const it = out.item;
  const d = it.data;
  const art = $('#item');
  const f = name => art.querySelector(`[data-f="${name}"]`);
  const isNew = it.kind === 'new';
  const name = d.name || it.helper;
  document.title = `${name} · Helpers dashboard`;
  $('#h1').textContent = isNew ? 'New helper' : 'Report';
  f('kind').textContent = isNew ? 'Suggested' : `Report: ${it.reason_label}`;
  f('urgent').hidden = !it.urgent;
  f('status').textContent = { open: '', done: '· Done', rejected: '· Turned down', spam: '· Spam' }[it.status];
  f('name').textContent = name;

  // what they sent, as a list
  const rows = isNew
    ? [
        ['Website', d.url, d.url],
        ['Phone', d.phone],
        ['What they do', d.what],
        ['Places, as they typed them', d.places.join(' · ')],
        ['Kind of help', d.categories.map(c => label('categories', c)).join(', ')],
        ['Getting in the door', d.access.map(a => label('access', a)).join(', ')],
        ['Cost', d.cost && label('cost', d.cost)],
        ['Languages', d.languages],
        ['Their note, just for you', d.note],
      ]
    : [
        ['Listing', `spiteivist.com/helpers/${it.helper}/`, `/helpers/${it.helper}/`],
        ['Reason', it.reason_label + (d.group ? ` (for ${d.group})` : '')],
        ['What they said', d.details],
        ['Source', d.source, d.source],
        ['Just on record?', d.recordOnly ? 'Yes: they said no action is needed right now.' : ''],
      ];
  rows.push(['Sent', when(it.created_at)]);
  const dl = $('#sent');
  for (const [term, value, link] of rows) {
    if (!value) continue;
    const dt = Object.assign(document.createElement('dt'), { textContent: term });
    const dd = document.createElement('dd');
    if (link) dd.append(Object.assign(document.createElement('a'), { href: link, textContent: value, rel: 'noopener noreferrer' }));
    else dd.textContent = value;
    dl.append(dt, dd);
  }

  // their email, if they left one
  if (it.email) {
    $('#contact').hidden = false;
    f('email').textContent = `${it.email}${it.notify ? '. Wants to hear when it\'s live.' : '.'}${it.ask_ok ? ' OK to email questions.' : ' Did not say OK to questions.'}`;
    if (it.ask_ok) {
      $('#ask').hidden = false;
      $('#ask').href = mailto(it.email, `About ${name}, from The Helpers`);
    }
    $('#forget input[name="id"]').value = id;
    $('#forget input[name="back"]').value = `/admin/item/?id=${id}`;
  }

  // close it without publishing: Done, Turn down, Spam, or back to To do
  const moves = $('#moves');
  moves.elements.id.value = id;
  for (const b of moves.querySelectorAll('button')) {
    b.hidden = b.value === it.status || (b.dataset.for === 'closed' && it.status === 'open');
  }

  if (!isNew) {
    $('#report-next').hidden = false;
    $('#edit-it').href = `/admin/listing/?id=${encodeURIComponent(it.helper)}&from=${id}`;
    $('#see-it').href = `/helpers/${it.helper}/`;
  } else if (it.status === 'open') {
    // a suggestion: fill the listing form with what they sent, places tidied up
    const lists = await (await fetch('/helpers/lists.json')).json();
    const places = d.places.map(p => tidyPlace(p, lists.states));
    fillEditor({ ...d, tags: [], places, languages: d.languages ? d.languages.split(',').map(s => s.trim()) : [] }, { inboxId: id, suggestedTags: d.tags });
    if (places.join() !== d.places.join()) {
      $('#e-places-typed').hidden = false;
      $('#e-places-typed').textContent = `They typed: ${d.places.join(' · ')}`;
    }
    $('#publish').hidden = false;
    sendEditor();
    // already on the list? match on the name or the website
    const plain = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const siteOf = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
    const twin = lists.helpers.find(h => plain(h.name) === plain(d.name) || (d.url && siteOf(h.url) && siteOf(h.url) === siteOf(d.url)));
    if (twin) {
      $('#dupe').hidden = false;
      $('#dupe a').textContent = twin.name;
      $('#dupe a').href = `/admin/listing/?id=${twin.id}`;
    }
  }
  art.hidden = false;
  say('');
}

async function listing() {
  const id = params.get('id');
  const from = Number(params.get('from')) || '';
  if (from) {
    $('#from').hidden = false;
    $('#from a').href = `/admin/item/?id=${from}`;
  }
  sendEditor();
  if (!id) {
    $('#h1').textContent = 'Add a helper';
    fillEditor({}, { inboxId: from });
    return;
  }
  say('Loading…');
  const out = await api(`listing?id=${encodeURIComponent(id)}`);
  if (!out.ok) return say(out.error);
  $('#h1').textContent = `Edit ${out.listing.name}`;
  document.title = `Edit ${out.listing.name} · Helpers dashboard`;
  $('#see').hidden = false;
  $('#see a').href = `/helpers/${out.id}/`;
  fillEditor(out.listing, { editing: out.id, inboxId: from });
  say('');
}

async function log() {
  say('Loading…');
  const out = await api('log');
  if (!out.ok) return say(out.error);
  const body = $('#log');
  for (const row of out.log) {
    const { node, f } = stamp('log-row');
    f('when').textContent = when(row.at);
    f('action').textContent = row.action;
    f('detail').textContent = row.detail || '';
    if (row.inbox_id) { f('item').hidden = false; f('item').href = `/admin/item/?id=${row.inbox_id}`; }
    if (row.helper) { f('helper').hidden = false; f('helper').href = `/helpers/${row.helper}/`; }
    body.append(node);
  }
  say(`${out.log.length} things in the log.`);
}

const pages = { inbox, item, listing, log };
pages[page]?.().catch(err => {
  if (!['locked', 'offline'].includes(err.message)) say(`Something broke: ${err.message}`);
});
