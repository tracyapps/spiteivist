/*
  The seed bomb toy on the toolkit page: click the concrete (or the button) and a crack opens and something grows.
  Seeded random, so the starting garden looks the same every visit.
*/
import { calm } from './bridge.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); return n; };


let s = 7;
const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
const r = (a, b) => a + rnd() * (b - a);
const cracks = document.getElementById('cracks'), plants = document.getElementById('plants'), fx = document.getElementById('fx'), slab = document.getElementById('slab');

const crack = (x, y, size = 1) => {
  const arms = 3 + Math.floor(rnd() * 3);
  for (let a = 0; a < arms; a++) {
    let ang = (a / arms) * Math.PI * 2 + r(-.4, .4), px = x, py = y, d = `M${x} ${y}`, len = 0;
    for (let k = 0, n = 4 + Math.floor(rnd() * 4); k < n; k++) {
      const seg = r(14, 34) * size; ang += r(-.6, .6);
      px += Math.cos(ang) * seg; py += Math.sin(ang) * seg; len += seg;
      d += ` L${px.toFixed(1)} ${py.toFixed(1)}`;
    }
    const p = el('path', { d, class: 'crack', 'stroke-width': (r(2, 4.5) * size).toFixed(1) });
    p.style.setProperty('--len', Math.ceil(len)); cracks.appendChild(p);
  }
};

const kinds = ['marigold', 'bloom', 'corn', 'sprout', 'marigold', 'bloom'];
const plant = (x, y, size = 1, kind, delay = 0) => {
  kind = kind || kinds[Math.floor(rnd() * kinds.length)];
  const h = (kind === 'corn' ? r(140, 200) : kind === 'sprout' ? r(40, 70) : r(80, 150)) * size;
  const g = el('g', { class: 'plant' }); g.style.setProperty('--dl', delay + 's');
  const bend = r(-14, 14) * size;
  g.appendChild(el('path', { d: `M${x} ${y} Q${x + bend} ${y - h / 2} ${x + bend / 2} ${y - h}`, stroke: '#2f9e44', 'stroke-width': 6 * size, fill: 'none', 'stroke-linecap': 'round' }));
  const lf = (ly, dir) => g.appendChild(el('path', { d: `M${x} ${ly} q${28 * dir * size} ${-6 * size} ${38 * dir * size} ${-30 * size} q${-26 * dir * size} ${-2 * size} ${-38 * dir * size} ${30 * size}Z`, fill: '#2f9e44', stroke: '#16110d', 'stroke-width': 2 }));
  lf(y - h * .3, 1); lf(y - h * .55, -1);
  const hx = x + bend / 2, hy = y - h, head = el('g', { class: 'head' });
  head.style.setProperty('--sw', r(-2, 0).toFixed(2) + 's');
  if (kind === 'marigold' || kind === 'bloom') {
    const pr = r(16, 26) * size;
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2, cx = hx + Math.cos(a) * pr * .9, cy = hy + Math.sin(a) * pr * .9;
      head.appendChild(el('ellipse', { cx, cy, rx: pr * .55, ry: pr * .35, transform: `rotate(${a * 180 / Math.PI} ${cx} ${cy})`, fill: kind === 'marigold' ? '#ffb627' : '#e2366f', stroke: '#16110d', 'stroke-width': 2 }));
    }
    head.appendChild(el('circle', { cx: hx, cy: hy, r: pr * .45, fill: kind === 'marigold' ? '#a8472a' : '#ffb627', stroke: '#16110d', 'stroke-width': 2 }));
  } else if (kind === 'corn') {
    head.appendChild(el('ellipse', { cx: hx, cy: hy + 20 * size, rx: 13 * size, ry: 32 * size, fill: '#ffd34d', stroke: '#16110d', 'stroke-width': 2 }));
  } else head.appendChild(el('circle', { cx: hx, cy: hy, r: 6 * size, fill: '#2f9e44' }));
  g.appendChild(head); plants.appendChild(g);
  while (plants.children.length > 60) plants.firstChild.remove();
};

[[900, 320, 1.2, 'corn'], [1040, 470, 1.1, 'marigold'], [780, 600, 1, 'bloom'], [1130, 680, 1.3, 'marigold'], [960, 720, 1, 'corn']]
  .forEach(([x, y, sz, k], i) => { crack(x, y, sz); plant(x, y, sz, k, .3 + i * .15); });

const countEl = document.getElementById('count');
let count = 5;
const bomb = (x, y) => {
  crack(x, y, r(.8, 1.3)); plant(x, y, r(.8, 1.25));
  if (!calm()) for (let k = 0; k < 10; k++) {
    const c = el('circle', { cx: x, cy: y, r: r(2, 5), fill: '#3a2618', class: 'dirt' });
    c.style.setProperty('--dx', r(-60, 60) + 'px'); c.style.setProperty('--dy', r(-70, 10) + 'px');
    fx.appendChild(c); setTimeout(() => c.remove(), 700);
  }
  countEl.textContent = ++count;
};
const toSvg = (cx, cy) => { const p = slab.createSVGPoint(); p.x = cx; p.y = cy; return p.matrixTransform(slab.getScreenCTM().inverse()); };
slab.addEventListener('click', e => { const p = toSvg(e.clientX, e.clientY); bomb(p.x, p.y); });
document.getElementById('bomb').addEventListener('click', () => {
  const b = slab.getBoundingClientRect();
  const p = toSvg(b.left + b.width * r(.45, .95), b.top + b.height * r(.45, .92));
  bomb(p.x, p.y);
});
