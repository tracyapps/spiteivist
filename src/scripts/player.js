/*
  SpiteBox, the podcast player.
  The playlist comes from src/content/episodes/ (built into the page as JSON).
  An episode with an audio file really plays. Without one, the tape runs so the player still feels alive.
*/
import { spite } from './spiteos.js';
import { remember } from './remember.js';

const $ = id => document.getElementById(id);
const eps = JSON.parse($('episodes-data').textContent);
const deck = $('deck'), seek = $('seek'), timeEl = $('time'), tick = $('tick');
const playB = $('play'), pi = $('pi'), pl = $('pl'), plLive = $('pl-live'), tray = $('np-tray'), vol = $('vol');
const audio = new Audio();
audio.preload = 'none';

const pad = n => String(n).padStart(2, '0');
const mmss = s => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;
const words = s => `${Math.floor(s / 60)} minutes ${Math.floor(s % 60)} seconds`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let cur = 0, pos = 0, playing = false, timer = null;

$('viz').innerHTML = Array.from({ length: 10 }, (_, k) => `<i style="--h:${40 + (k * 37) % 60}%;--d:${(k % 5) * -.12}s"></i>`).join('');

const renderPl = () => {
  pl.innerHTML = eps.map((e, k) => `<li><button class="trk" type="button" data-k="${k}" ${k === cur ? 'aria-current="true"' : ''}><span>${pad(e.n)}</span><span>${esc(e.title)}</span><span>${mmss(e.dur)}</span></button><button class="notes" type="button" data-notes="${k}" aria-label="Episode page: ${esc(e.title)}">notes</button></li>`).join('');
};
const draw = () => {
  const e = eps[cur];
  if (!e) return;
  seek.max = e.dur;
  seek.value = Math.floor(pos);
  seek.setAttribute('aria-valuetext', `${words(pos)} of ${words(e.dur)}`);
  if (Math.abs(pos - lastKept) >= 10) { lastKept = pos; keep(); }
  timeEl.innerHTML = `${mmss(pos)} <small>/ ${mmss(e.dur)}</small>`;
  tray.textContent = playing ? '♪ ' + e.title : '';
};
// remember which episode and how far in, so SpiteBox picks up where the visitor left off.
// "used" stays false until the visitor actually touches the player, so just visiting saves nothing.
let used = false;
const keep = () => { if (used && eps[cur]) remember.set('player', { slug: eps[cur].slug, pos: Math.floor(pos) }); };
let lastKept = 0;

const load = (k, at = 0, quiet = false) => {
  if (!eps.length) return;
  cur = (k + eps.length) % eps.length;
  pos = at;
  const e = eps[cur];
  tick.textContent = `${pad(e.n)}. ${e.title}  ·  Spiteivist podcast  ·  `;
  if (e.audio) { audio.src = e.audio; if (at) audio.addEventListener('loadedmetadata', () => { audio.currentTime = at; }, { once: true }); }
  else { audio.removeAttribute('src'); audio.load(); }
  renderPl();
  draw();
  if (!quiet) { used = true; keep(); }
  plLive.textContent = `Episode ${e.n}: ${e.title}`;
};
const setPlaying = on => {
  if (!eps.length) return;   // no episodes yet: SpiteBox shows "coming soon" instead
  playing = on;
  if (on) used = true;
  deck.classList.toggle('playing', on);
  playB.setAttribute('aria-pressed', on);
  playB.setAttribute('aria-label', on ? 'Pause' : 'Play');
  pi.setAttribute('d', on ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3 L21 12 L6 21Z');
  clearInterval(timer);
  if (!on) keep();
  const e = eps[cur];
  if (e?.audio) {
    if (on) audio.play().catch(() => setPlaying(false)); else audio.pause();
  } else if (on) {
    timer = setInterval(() => { pos += 1; if (pos >= e.dur) load(cur + 1); draw(); }, 1000);
  }
  draw();
};
audio.addEventListener('timeupdate', () => { pos = audio.currentTime; draw(); });
audio.addEventListener('loadedmetadata', () => { if (isFinite(audio.duration)) { eps[cur].dur = Math.round(audio.duration); draw(); } });
audio.addEventListener('ended', () => { load(cur + 1); setPlaying(true); });

playB.addEventListener('click', () => setPlaying(!playing));
$('stop').addEventListener('click', () => { setPlaying(false); pos = 0; audio.currentTime = 0; draw(); keep(); });
$('next').addEventListener('click', () => { const was = playing; load(cur + 1); setPlaying(was); });
$('prev').addEventListener('click', () => {
  if (pos > 5) { pos = 0; audio.currentTime = 0; draw(); } else { const was = playing; load(cur - 1); setPlaying(was); }
});
seek.addEventListener('input', () => { pos = +seek.value; if (eps[cur]?.audio) audio.currentTime = pos; draw(); });
vol.addEventListener('input', () => { audio.volume = vol.value / 100; });
audio.volume = vol.value / 100;

const notesFor = k => spite.browse(`/podcast/${eps[k].slug}/`, { title: eps[k].title });
pl.addEventListener('click', e => {
  const t = e.target.closest('.trk');
  if (t) { load(+t.dataset.k); setPlaying(true); pl.querySelector(`[data-k="${t.dataset.k}"]`).focus(); }
  const n = e.target.closest('.notes');
  if (n) notesFor(+n.dataset.notes);
});
$('details').addEventListener('click', () => notesFor(cur));
const plT = $('pl-toggle');
plT.addEventListener('click', () => {
  const on = plT.getAttribute('aria-expanded') !== 'true';
  plT.setAttribute('aria-expanded', on);
  pl.hidden = !on;
});

/* play an episode by its folder name, e.g. from the "Play in SpiteBox" button on an episode page */
export const playEpisode = slug => {
  const k = eps.findIndex(x => x.slug === slug);
  if (k < 0) return;
  load(k);
  setPlaying(true);
  spite.open('w-player', { focus: false });
};
window.addEventListener('message', e => {
  if (e.origin === location.origin && e.data?.spitePlay) playEpisode(e.data.spitePlay);
});

window.addEventListener('pagehide', keep);

// start where they left off last time (or at the first episode)
const saved = remember.get('player');
const savedAt = saved ? eps.findIndex(e => e.slug === saved.slug) : -1;
if (savedAt > -1) { used = true; load(savedAt, Math.min(saved.pos || 0, eps[savedAt].dur - 1), true); } else load(0, 0, true);
