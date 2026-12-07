/* The network page's radio dial: tune between stations with a click or the arrow keys. */
const dial = document.getElementById('dial');
const needle = document.getElementById('needle');
const now = document.getElementById('now');
const stations = [...dial.querySelectorAll('.stn')];
const cards = [...document.querySelectorAll('.card[data-i]')];

const tune = i => {
  const b = stations[i];
  needle.style.left = b.style.left;
  stations.forEach(s => s.setAttribute('aria-pressed', s === b));
  cards.forEach(c => c.classList.toggle('sel', c.dataset.i == i));
  now.textContent = b.dataset.now;
};
dial.addEventListener('click', e => { const b = e.target.closest('.stn'); if (b) tune(stations.indexOf(b)); });
dial.addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || !e.target.closest('.stn')) return;
  const n = (stations.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1) + stations.length) % stations.length;
  tune(n); stations[n].focus(); e.preventDefault();
});
tune(0);
