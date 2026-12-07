/*
  SpiteOS wallpapers.
  Two kinds:
    1. Drawn presets (below): each is a small function that draws an SVG at any width and height,
       so one design fills the desktop, its thumbnail, and phone/computer downloads.
    2. Image wallpapers: put the file in public/wallpapers/ and list it in src/data/wallpapers.json:
         { "id": "my-paper", "name": "My paper", "file": "/wallpapers/my-paper.png", "credit": "Made by …" }
  The visitor's pick is remembered in their browser (localStorage), nowhere else.
*/
import { spite as S } from './spiteos.js';
const desk = S.desk;
const $ = id => document.getElementById(id);

// seeded random: the same wallpaper looks the same every time
const seeded = seed => { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const wrap = (W, H, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${body}</svg>`;
const word = (W, H, text, fill, extra = '') => `<text x="${W * 1.01}" y="${H * 1.04}" text-anchor="end" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${Math.min(W * .34, H * .5)}" letter-spacing="-${Math.min(W, H) * .02}" fill="${fill}" ${extra}>${text}</text>`;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const flower = (x, y, r, petal, centre) => {
  let p = '';
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; p += `<ellipse cx="${x + Math.cos(a) * r}" cy="${y + Math.sin(a) * r}" rx="${r * .6}" ry="${r * .38}" transform="rotate(${a * 57.3} ${x + Math.cos(a) * r} ${y + Math.sin(a) * r})" fill="${petal}" stroke="#16110d" stroke-width="${r * .1}"/>`; }
  return p + `<circle cx="${x}" cy="${y}" r="${r * .5}" fill="${centre}" stroke="#16110d" stroke-width="${r * .1}"/>`;
};
const pattern = (kind, colour, m) => {
  if (kind === 'stripes') return `<pattern id="pt" width="${m * 2.8}" height="${m * 2.8}" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="${m * .2}" height="${m * 2.8}" fill="${colour}"/></pattern>`;
  if (kind === 'dots') return `<pattern id="pt" width="${m}" height="${m}" patternUnits="userSpaceOnUse"><circle cx="${m / 2}" cy="${m / 2}" r="${m * .2}" fill="${colour}"/></pattern>`;
  if (kind === 'waves') return `<pattern id="pt" width="${m * 4}" height="${m * 2}" patternUnits="userSpaceOnUse"><path d="M0 ${m} q${m} ${-m} ${m * 2} 0 t${m * 2} 0" fill="none" stroke="${colour}" stroke-width="${m * .18}"/></pattern>`;
  return '';
};

const presets = [
  { id: 'blood-orange', name: 'Blood orange', make: (W, H) => {
    const m = Math.min(W, H) / 40;
    return wrap(W, H, `<rect width="${W}" height="${H}" fill="#ff5f1f"/><rect width="${W}" height="${H}" fill="url(#pt)"/>
      <circle cx="${W * .82}" cy="${H * .2}" r="${Math.min(W, H) * .16}" fill="#ffd60a"/>
      <circle cx="${W * .82}" cy="${H * .2}" r="${Math.min(W, H) * .22}" fill="none" stroke="#ffd60a" stroke-opacity=".45" stroke-width="${m * .7}"/>
      ${word(W, H, 'spite', '#ff7a3d')}`, pattern('stripes', 'rgba(0,0,0,.05)', m));
  } },
  { id: 'concrete-bloom', name: 'Concrete bloom', make: (W, H) => {
    const r = seeded(11), m = Math.min(W, H);
    let cracks = '', blooms = '';
    for (let c = 0; c < 6; c++) {
      let x = W * (.45 + r() * .5), y = H * (.35 + r() * .6), d = `M${x} ${y}`;
      const fx = x, fy = y;
      for (let k = 0; k < 7; k++) { x += (r() - .5) * m * .14; y += (r() - .5) * m * .14; d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; }
      cracks += `<path d="${d}" fill="none" stroke="#2a2420" stroke-width="${m * .006}" stroke-linecap="round"/>`;
      const h = m * (.08 + r() * .1);
      blooms += `<path d="M${fx} ${fy} q${m * .02} ${-h / 2} 0 ${-h}" stroke="#2f9e44" stroke-width="${m * .012}" fill="none"/>` + flower(fx, fy - h, m * (.025 + r() * .015), c % 2 ? '#e2366f' : '#ffb627', c % 2 ? '#ffb627' : '#a8472a');
    }
    return wrap(W, H, `<rect width="${W}" height="${H}" fill="#9a958f"/><rect width="${W}" height="${H}" fill="url(#pt)"/>
      <path d="M0 ${H / 2} H${W} M${W / 2} 0 V${H}" stroke="#87827c" stroke-width="${m * .01}"/>${cracks}${blooms}`, pattern('dots', 'rgba(60,55,50,.25)', m / 22));
  } },
  { id: 'riso-riot', name: 'Riso riot', make: (W, H) => {
    const m = Math.min(W, H);
    return wrap(W, H, `<rect width="${W}" height="${H}" fill="#fdfbf7"/><rect width="${W}" height="${H}" fill="url(#pt)"/>
      <circle cx="${W * .72}" cy="${H * .38}" r="${m * .34}" fill="#0078bf" fill-opacity=".92"/>
      ${word(W, H, 'SPITE', '#ff48b0', `transform="translate(${m * .012} ${m * .01})"`)}${word(W, H, 'SPITE', '#141414')}`, pattern('dots', 'rgba(255,72,176,.55)', m / 30));
  } },
  { id: 'plum-night', name: 'Plum night', make: (W, H) => {
    const r = seeded(5), m = Math.min(W, H);
    let stars = '';
    for (let k = 0; k < 90; k++) stars += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H * .8).toFixed(0)}" r="${(m * (.002 + r() * .004)).toFixed(1)}" fill="${k % 4 ? '#5be3b5' : '#ff86cc'}"/>`;
    return wrap(W, H, `<rect width="${W}" height="${H}" fill="#1d0b22"/>${stars}
      <circle cx="${W * .8}" cy="${H * .22}" r="${m * .13}" fill="#ffd60a"/><circle cx="${W * .8 + m * .06}" cy="${H * .22 - m * .03}" r="${m * .12}" fill="#1d0b22"/>
      ${word(W, H, 'spite', 'none', `stroke="#5be3b5" stroke-width="${m * .006}"`)}`);
  } },
  { id: 'land-and-sun', name: 'Land and sun', make: (W, H) => {
    const m = Math.min(W, H), cols = ['#ffb627', '#a8472a', '#5b2a1a', '#3a2618', '#24160d'];
    let bands = '';
    cols.forEach((c, k) => {
      const y = H * (.5 + k * .1), a = m * .03;
      bands += `<path d="M0 ${y} Q${W * .25} ${y - a} ${W * .5} ${y} T${W} ${y} V${H} H0Z" fill="${c}"/>`;
    });
    return wrap(W, H, `<rect width="${W}" height="${H}" fill="#ffd9c2"/>
      <circle cx="${W * .5}" cy="${H * .5}" r="${m * .26}" fill="#ff5f1f"/><circle cx="${W * .5}" cy="${H * .5}" r="${m * .19}" fill="#ffd60a"/>${bands}
      <path d="M${W * .2} ${H * .5} q${m * .02} ${-m * .06} 0 ${-m * .12} M${W * .2} ${H * .44} q${-m * .05} 0 ${-m * .06} ${-m * .04} q${m * .05} 0 ${m * .06} ${m * .04}" stroke="#2f9e44" stroke-width="${m * .01}" fill="#2f9e44"/>`);
  } }
];
const custom = (W, H) => {
  const g = $('wp-ground').value, a = $('wp-accent').value, kind = $('wp-pattern').value, m = Math.min(W, H);
  const text = esc(($('wp-text').value || 'spite').slice(0, 14));
  return wrap(W, H, `<rect width="${W}" height="${H}" fill="${g}"/>${kind !== 'none' ? `<rect width="${W}" height="${H}" fill="url(#pt)"/>` : ''}
    <circle cx="${W * .8}" cy="${H * .22}" r="${m * .15}" fill="${a}"/>
    ${$('wp-word').checked ? word(W, H, text, a, 'fill-opacity=".55"') : ''}`, pattern(kind, a + '55', m / 30));
};
const images = JSON.parse(document.getElementById('wallpaper-images')?.textContent || '[]');
const imageFor = id => images.find(i => i.id === id);
const makerFor = id => id === 'custom' ? custom : (presets.find(p => p.id === id) || presets[0]).make;
const url = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/* ---------- apply to the desktop and remember the choice ---------- */
let current = 'blood-orange';
try {
  const saved = JSON.parse(localStorage.getItem('spite-wallpaper') || 'null');
  if (saved) {
    current = saved.id;
    if (saved.c) { $('wp-ground').value = saved.c.g; $('wp-accent').value = saved.c.a; $('wp-pattern').value = saved.c.p; $('wp-word').checked = saved.c.w; $('wp-text').value = saved.c.t || 'spite'; }
  }
} catch (e) {}
const nameOf = id => id === 'custom' ? 'your own design' : (imageFor(id) || presets.find(p => p.id === id) || presets[0]).name;
const paint = () => {
  const W = Math.max(800, desk.clientWidth), H = Math.max(600, desk.clientHeight);
  const img = imageFor(current);
  desk.style.backgroundImage = img ? `url("${encodeURI(img.file)}")` : url(makerFor(current)(W, H));
  desk.style.backgroundSize = 'cover';
  desk.style.backgroundPosition = 'center';
};
const save = () => {
  try { localStorage.setItem('spite-wallpaper', JSON.stringify({ id: current, c: { g: $('wp-ground').value, a: $('wp-accent').value, p: $('wp-pattern').value, w: $('wp-word').checked, t: $('wp-text').value } })); } catch (e) {}
};
const use = id => {
  current = id; paint(); save(); renderPicks();
  $('wp-status').textContent = `Wallpaper set: ${nameOf(id)}.`;
};
document.querySelector('.paper-name')?.setAttribute('hidden', '');
paint();
let rt;
const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(paint, 200); });
ro.observe(desk);

/* ---------- the picker ---------- */
const list = $('papers');
const renderPicks = () => {
  list.innerHTML = presets.map(p => `<li><button class="paper-pick" type="button" data-id="${p.id}" aria-pressed="${current === p.id}"><span class="thumb" style='background-image:${url(p.make(320, 200))}'></span><span class="nm">${p.name}</span></button></li>`).join('')
    + images.map(i => `<li><button class="paper-pick" type="button" data-id="${esc(i.id)}" aria-pressed="${current === i.id}"><span class="thumb" style="background-image:url('${encodeURI(i.file)}')"></span><span class="nm">${esc(i.name)}</span></button></li>`).join('')
    + `<li><button class="paper-pick" type="button" data-id="custom" aria-pressed="${current === 'custom'}"><span class="thumb" style='background-image:${url(custom(320, 200))}'></span><span class="nm">Your own</span></button></li>`;
};
renderPicks();
list.addEventListener('click', e => { const b = e.target.closest('.paper-pick'); if (b) { use(b.dataset.id); list.querySelector(`[data-id="${b.dataset.id}"]`).focus(); } });
$('wp-use-diy').addEventListener('click', () => use('custom'));
['wp-ground', 'wp-accent', 'wp-pattern', 'wp-word', 'wp-text'].forEach(id => $(id).addEventListener('input', () => {
  const t = list.querySelector('[data-id="custom"] .thumb');
  if (t) t.style.backgroundImage = url(custom(320, 200));
  if (current === 'custom') { paint(); save(); }
}));

/* ---------- downloads for phones and computers ---------- */
const sizes = { phone: [1179, 2556], desktop: [2560, 1440] };
const toPng = (svg, W, H) => new Promise((res, rej) => {
  const img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H); c.toBlob(b => b ? res(b) : rej(new Error('render')), 'image/png'); };
  img.onerror = rej;
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
});
const saveFile = (blob, filename) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};
$('wp-dl').addEventListener('click', async e => {
  const b = e.target.closest('[data-size]'); if (!b) return;
  const img = imageFor(current);
  if (img) {
    const a = Object.assign(document.createElement('a'), { href: img.file, download: img.file.split('/').pop() });
    a.click();
    $('wp-status').textContent = `Downloading ${img.name}.`;
    return;
  }
  const [W, H] = sizes[b.dataset.size];
  $('wp-status').textContent = 'Drawing it at full size…';
  try {
    saveFile(await toPng(makerFor(current)(W, H), W, H), `spiteivist-${current}-${b.dataset.size}.png`);
    $('wp-status').textContent = `Saved ${W} by ${H}. Go make your lock screen furious.`;
  } catch {
    $('wp-status').textContent = 'That download did not go through. Try again, or try another browser.';
  }
});
