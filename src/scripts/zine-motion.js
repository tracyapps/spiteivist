const reader = document.querySelector('[data-zine-reader]');
const pause = reader?.querySelector('[data-zine-pause]');
const sheets = [...(reader?.querySelectorAll('[data-zine-motion]') ?? [])];

if (pause && sheets.length) {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  let pointer = null;
  let frame = 0;
  let paused = false;

  const calm = () => paused || reduced.matches || root.classList.contains('calm');
  const clamp = n => Math.max(-1, Math.min(1, n));
  const reset = sheet => {
    for (const key of ['--zine-x', '--zine-y', '--zine-scroll', '--zine-progress']) sheet.style.removeProperty(key);
  };

  function draw() {
    frame = 0;
    if (calm()) return;
    for (const sheet of visible) {
      const rect = sheet.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const inside = pointer && pointer.x >= rect.left && pointer.x <= rect.right
        && pointer.y >= rect.top && pointer.y <= rect.bottom;
      const amplitude = Math.min(25, rect.width * .04);
      const x = inside ? clamp((pointer.x - centerX) / (rect.width / 2)) : 0;
      const y = inside ? clamp((pointer.y - centerY) / (rect.height / 2)) : 0;
      const travel = clamp((innerHeight / 2 - centerY) / ((innerHeight + rect.height) / 2));
      sheet.style.setProperty('--zine-x', `${x * amplitude}px`);
      sheet.style.setProperty('--zine-y', `${y * amplitude}px`);
      sheet.style.setProperty('--zine-scroll', `${travel * amplitude}px`);
      sheet.style.setProperty('--zine-progress', String((travel + 1) / 2));
    }
  }

  function schedule() {
    if (!frame && !calm()) frame = requestAnimationFrame(draw);
  }

  function update() {
    const systemPause = reduced.matches || root.classList.contains('calm');
    pause.hidden = systemPause;
    pause.setAttribute('aria-pressed', String(paused));
    reader.classList.toggle('zine-still', calm());
    if (calm()) {
      pointer = null;
      sheets.forEach(reset);
    } else {
      schedule();
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else {
        visible.delete(target);
        reset(target);
      }
    }
    schedule();
  });
  sheets.forEach(sheet => observer.observe(sheet));
  pause.addEventListener('click', () => {
    paused = !paused;
    update();
  });
  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || calm()) return;
    pointer = { x: event.clientX, y: event.clientY };
    schedule();
  }, { passive: true });
  function clearPointer() {
    pointer = null;
    schedule();
  }
  root.addEventListener('pointerleave', clearPointer);
  window.addEventListener('blur', clearPointer);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', update);
  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ['class'] });
  update();
}

// Escape dismisses a hover or keyboard hint without moving focus.
for (const hint of reader?.querySelectorAll('.zine-hotspot-wrap') ?? []) {
  const show = () => hint.removeAttribute('data-zine-dismissed');
  hint.addEventListener('pointerenter', show);
  hint.addEventListener('focusin', show);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && hint.matches(':hover, :focus-within')) hint.setAttribute('data-zine-dismissed', '');
  });
}
