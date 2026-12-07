/* The little toys inside desktop windows. */
import { remember } from './remember.js';

/* ---------- Take action: ticked boxes stay ticked on the next visit ---------- */
const boxes = [...document.querySelectorAll('#w-act input[data-remember]')];
const ticked = new Set(remember.get('actions', []));
boxes.forEach(b => {
  b.checked = ticked.has(b.dataset.remember);
  b.addEventListener('change', () => {
    remember.set('actions', boxes.filter(x => x.checked).map(x => x.dataset.remember));
  });
});

/* ---------- grad[hue]ly taster: pick a swatch, then pick where it goes ---------- */
const swBox = document.getElementById('sw');
const swMsg = document.getElementById('sw-msg');
if (swBox) {
  const N = 7;
  let order = [], picked = null;
  const pct = v => Math.round(v / (N - 1) * 100);
  const render = () => {
    swBox.innerHTML = order.map((v, k) => `<button class="sw" type="button" data-k="${k}" style="--k:${k};background:color-mix(in oklab,#d10069 ${pct(v)}%,#ffe14d)" aria-pressed="${picked === k}" aria-label="Position ${k + 1}: ${pct(v)} percent dark"></button>`).join('');
  };
  const shuffle = () => {
    order = [...Array(N).keys()];
    do { order.sort(() => Math.random() - .5); } while (order.every((v, k) => v === k));
    picked = null;
    swBox.classList.remove('solved');
    swMsg.textContent = '';
    render();
  };
  swBox.addEventListener('click', e => {
    const b = e.target.closest('.sw'); if (!b) return;
    const k = +b.dataset.k;
    if (picked === null) { picked = k; render(); swBox.querySelector(`[data-k="${k}"]`).focus(); return; }
    [order[picked], order[k]] = [order[k], order[picked]];
    picked = null;
    render();
    swBox.querySelector(`[data-k="${k}"]`).focus();
    if (order.every((v, i) => v === i)) { swBox.classList.add('solved'); swMsg.textContent = 'Sorted. Your eye is sharper than any algorithm.'; }
  });
  document.getElementById('shuffle').addEventListener('click', shuffle);
  shuffle();
}
