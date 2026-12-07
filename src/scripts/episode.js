/* Episode pages: chapters jump to the matching line in the transcript. */
import { calm } from './bridge.js';

const toSec = t => t.split(':').reduce((a, v) => a * 60 + +v, 0);
document.getElementById('chap')?.addEventListener('click', e => {
  const b = e.target.closest('button[data-t]'); if (!b) return;
  const lines = [...document.querySelectorAll('.line')];
  const line = lines.find(l => toSec(l.dataset.t) >= toSec(b.dataset.t)) || lines[0];
  if (!line) return;
  lines.forEach(l => l.classList.remove('hit'));
  line.classList.add('hit');
  line.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
  line.setAttribute('tabindex', '-1');
  line.focus({ preventScroll: true });
});
