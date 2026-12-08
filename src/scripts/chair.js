/*
  "Pull up a chair": one form for every kind of contribution.

  Where it sends: "formEndpoint" in src/data/site.json. It POSTs JSON there, so it works with a form
  service (Formspree, Basin and similar) or a small function on whatever host the site ends up on.
  Until an endpoint is set, the form never pretends it sent: it offers "Copy my message" instead.

  Open it from any HTML on the desktop with data-chair="zine" data-about="Zine",
  or from a page inside the browser window with data-ask (see bridge.js).
*/
import { spite as S } from './spiteos.js';

const $ = id => document.getElementById(id);
const LABELS = { zine: 'Zine', network: 'Podcast network', wallpaper: 'Wallpaper', link: 'Link or resource', correction: 'Fix', help: 'Help', other: 'Other' };
const TIPS = {
  zine: 'Tell us your idea. Drafts, sketches and half-formed rage welcome. Link to it if it exists somewhere already.',
  network: 'Tell us about your show: what it is about, who makes it, and where people listen. Put its link below.',
  wallpaper: 'Link to your design (a share link to the image is perfect). Phone and computer sizes both welcome.',
  link: 'What is the resource, who is it for, and why does it belong here?',
  correction: 'What is wrong, and what should it say instead? A source helps.',
  help: 'What would you like to help with? Writing, editing, design, code, audio, organizing, showing up.',
  other: 'Anything at all. Ideas, questions, encouragement, complaints.',
};
const NEEDS_CONTACT = ['zine', 'network', 'wallpaper', 'help'];

const form = $('chair-form'), type = $('f-type'), about = $('f-about'), tip = $('f-tip');
const nameI = $('f-name'), contact = $('f-contact'), link = $('f-link'), msg = $('f-msg'), honey = $('f-hp');
const status = $('f-status'), copyB = $('f-copy'), sendB = $('f-send');
const endpoint = form.dataset.endpoint || '';

const syncType = () => {
  tip.textContent = TIPS[type.value];
  $('f-contact-req').textContent = NEEDS_CONTACT.includes(type.value) ? '(needed so we can write back)' : '(optional)';
};
type.addEventListener('change', syncType);

export const openChair = (kind, where, from) => {
  if (LABELS[kind]) type.value = kind;
  about.value = where || '';
  syncType();
  status.textContent = '';
  copyB.hidden = true;
  S.open('w-chair', { from });
  type.focus();
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-chair]');
  if (b && !(b.tagName === 'A' && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey))) { e.preventDefault(); openChair(b.dataset.chair, b.dataset.about, b); }
});
$('b-suggest').addEventListener('click', e => {
  const page = S.current();
  openChair('correction', page ? `${page.title || ''} (${page.path})`.trim() : '', e.currentTarget);
});
// pages inside the browser window ask for the form with a message
window.addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  const d = e.data || {};
  if (d.spiteSubmit) openChair(d.spiteSubmit.type, d.spiteSubmit.about, $('b-suggest'));
});

/* ---------- checking the form ---------- */
const flag = (input, errId, bad) => {
  input.setAttribute('aria-invalid', bad ? 'true' : 'false');
  $(errId).hidden = !bad;
  return bad;
};
const validate = () => {
  const bad = [];
  if (flag(msg, 'f-msg-err', !msg.value.trim())) bad.push(msg);
  if (flag(contact, 'f-contact-err', NEEDS_CONTACT.includes(type.value) && !contact.value.trim())) bad.push(contact);
  if (flag(link, 'f-link-err', link.value.trim() && !/^https:\/\//i.test(link.value.trim()))) bad.push(link);
  if (bad.length) bad[0].focus();
  return !bad.length;
};
const entry = () => ({
  type: type.value,
  about: about.value.trim().slice(0, 200),
  name: nameI.value.trim().slice(0, 100),
  contact: contact.value.trim().slice(0, 200),
  link: link.value.trim().slice(0, 500),
  message: msg.value.trim().slice(0, 5000),
  sentAt: new Date().toISOString(),
});
const asText = e => [
  `${LABELS[e.type]}${e.about ? ' · ' + e.about : ''}`,
  e.name ? `From: ${e.name}` : '',
  e.contact ? `Reach me: ${e.contact}` : '',
  e.link ? `Link: ${e.link}` : '',
].filter(Boolean).join('\n') + '\n\n' + e.message;

/* ---------- sending ---------- */
let busy = false, lastText = '';
const cantSend = why => {
  status.textContent = why + ' You can copy your message and send it to tapps another way.';
  copyB.hidden = false;
};
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (busy || !validate()) return;
  const en = entry();
  lastText = asText(en);
  if (honey.value) { status.textContent = 'Got it. Thank you for pulling up a chair.'; return; } // a bot filled the hidden field
  if (!endpoint) { cantSend('Sending is not switched on yet.'); return; }
  busy = true;
  sendB.disabled = true;
  status.textContent = 'Sending…';
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(en),
    });
    if (!res.ok) throw new Error(String(res.status));
    status.textContent = 'Got it. Thank you for pulling up a chair.';
    msg.value = '';
    link.value = '';
  } catch {
    cantSend('That did not send.');
  } finally {
    busy = false;
    sendB.disabled = false;
  }
});
copyB.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(lastText || asText(entry()));
    status.textContent = 'Copied. Paste it anywhere tapps will see it.';
  } catch {
    status.textContent = 'Copying was blocked here. Select the text in the form and copy it by hand.';
  }
});
syncType();
