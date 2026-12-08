/*
  The bridge between an inner page and SpiteOS.
  Inside SpiteOS (in the browser window), a page talks to the desktop with postMessage:
    spitePage   -> "I'm showing this address and title" (updates the address bar and back/forward)
    spitePlay   -> "play this episode in SpiteBox"
    spiteOpen   -> "open this desktop window"
    spiteSubmit -> "open the Pull up a chair form"
    spiteHover  -> "this link is being pointed at or tabbed to" (SpiteOS shows where it goes, like a status bar)
  and listens for spiteCalm (the Pause motion button).
  Opened on its own, the same buttons send people to SpiteOS with the right thing open.
*/
const root = document.documentElement;
const framed = window.parent !== window;
const tell = msg => framed && window.parent.postMessage(msg, location.origin);

window.addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  if (e.data && 'spiteCalm' in e.data) root.classList.toggle('calm', !!e.data.spiteCalm);
});

tell({ spitePage: location.pathname, title: document.title.split(' · ')[0] });

// tell SpiteOS which link is being pointed at or tabbed to, so it can show the address (no mystery links)
if (framed) {
  let hovered = null, focused = null, last;
  const linkOf = el => el?.closest?.('a[href]')?.href || null;
  const send = () => { const h = hovered || focused; if (h !== last) { last = h; tell({ spiteHover: h }); } };
  document.addEventListener('pointerover', e => { hovered = linkOf(e.target); send(); });
  document.addEventListener('pointerout', e => { if (!e.relatedTarget) { hovered = null; send(); } });
  document.addEventListener('focusin', e => { focused = linkOf(e.target); send(); });
  document.addEventListener('focusout', () => { focused = null; send(); });
  window.addEventListener('pagehide', () => tell({ spiteHover: null }));
}

// Buttons anywhere on a page:
//   data-ask="link" data-about="Toolkit"   -> opens Pull up a chair
//   data-play="holy-rage"                  -> plays an episode in SpiteBox
//   data-window="w-player"                 -> opens a desktop window
document.addEventListener('click', e => {
  const ask = e.target.closest('[data-ask]');
  if (ask) {
    const m = { type: ask.dataset.ask, about: ask.dataset.about || document.title.split(' · ')[0] };
    if (framed) tell({ spiteSubmit: m });
    else location.href = `/?chair=${encodeURIComponent(m.type)}&about=${encodeURIComponent(m.about)}`;
  }
  const play = e.target.closest('[data-play]');
  if (play) {
    if (framed) tell({ spitePlay: play.dataset.play });
    else location.href = `/?play=${encodeURIComponent(play.dataset.play)}`;
  }
  const win = e.target.closest('[data-window]');
  if (win) {
    if (framed) tell({ spiteOpen: win.dataset.window });
    else location.href = `/?window=${encodeURIComponent(win.dataset.window)}`;
  }
});

export const calm = () => root.classList.contains('calm');
