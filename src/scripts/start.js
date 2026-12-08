/*
  What's open when SpiteOS starts. (On phones: just the home screen, unless the address asks for an app.)
  Links from inner pages can ask for something to be open:
    /?open=/toolkit/          open a page in the browser window
    /?window=w-player         open a window
    /?play=holy-rage          play an episode
    /?chair=zine&about=Zine   open Pull up a chair
*/
import { spite } from './spiteos.js';
import { playEpisode } from './player.js';
import { openChair } from './chair.js';

const q = new URLSearchParams(location.search);
const safePath = p => (p && p.startsWith('/') && !p.startsWith('//') ? p : null);

const phone = spite.phone();

if (phone) {
  // phones start on the home screen. (A page asked for with ?open= opens as itself: see the script at the top of index.astro.)
  // the address stays a plain "/" so the phone's back button lands on the home screen
  if (q.toString()) history.replaceState(null, '', '/');
  // came back to the home screen (or reloaded) with an app open: open it again
  else if (history.state?.spiteApp) spite.open(history.state.spiteApp, { focus: false });
} else {
  spite.open('w-player', { focus: false });
  spite.open('w-welcome', { focus: false });
  // once fonts have loaded the menu bar's height (and so the icon columns) can shift a little:
  // place these two again, unless someone has already dragged them
  window.addEventListener('load', () => ['w-player', 'w-welcome'].forEach(id => {
    const w = document.getElementById(id);
    if (!w.hidden && !w.dataset.moved) spite.place(w);
  }));
  if (safePath(q.get('open'))) spite.browse(safePath(q.get('open')));
  if (location.hash === '#toolkit') spite.browse('/toolkit/', { title: 'Toolkit' });
}
if (q.get('window')?.startsWith('w-')) spite.open(q.get('window'));
if (q.get('play')) playEpisode(q.get('play'));
if (q.get('chair')) openChair(q.get('chair'), q.get('about') || '');

// Patriarchy.exe crashes onto the screen after a few seconds (wide screens only, so phones don't jump around)
if (spite.wide.matches && !q.toString()) {
  setTimeout(() => {
    const w = document.getElementById('w-pat');
    if (w && w.hidden && !spite.dumped.includes('pat')) {
      spite.open('w-pat', { focus: false });
      spite.say('Patriarchy.exe has stopped responding. It is on the desktop.');
    }
  }, 6000);
}
