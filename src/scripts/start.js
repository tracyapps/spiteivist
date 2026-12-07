/*
  What's open when SpiteOS starts.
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

spite.open('w-player', { focus: false });
spite.open('w-welcome', { focus: false });

if (safePath(q.get('open'))) spite.browse(safePath(q.get('open')));
if (q.get('window')?.startsWith('w-')) spite.open(q.get('window'));
if (q.get('play')) playEpisode(q.get('play'));
if (q.get('chair')) openChair(q.get('chair'), q.get('about') || '');
if (location.hash === '#toolkit') spite.browse('/toolkit/', { title: 'Toolkit' });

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
