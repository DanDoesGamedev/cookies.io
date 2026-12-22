// Fake loading bars. The trick depends on the mode: do_opposite (reverse), look_away (stall99), wiggle (wiggle).
import { h } from '../dom.js';
import { sfx } from '../audio.js';
import { makeLoader } from '../core/loader.js';

export function loader(root, trap, ctx) {
  const c = trap.copy;
  const T = ctx.tunables;
  const { mode } = trap.params;
  const bar = makeLoader(mode, T);
  const id = `t-${trap.id}`;

  const fillEl = h('div', { class: 'bar-fill' });
  const track = h('div', { class: 'bar', role: 'progressbar', 'aria-labelledby': id, 'aria-valuemin': '0', 'aria-valuemax': '100' }, fillEl);
  const pct = h('span', { class: 'pct' });
  const status = h('span', { class: 'load-status' });
  const hint = h('p', { class: 'load-hint', 'aria-live': 'polite' });
  const buttons = (c.buttons || []).map(b => h('button', { class: 'btn btn-quiet', 'data-does': b.does, text: b.label, onclick: () => { bar.press(b.does); if (b.toast) ctx.toast(b.toast); } }));
  const el = h('div', { class: 'trap loader', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
    h('h2', { id, text: c.title }), h('p', { text: c.body }),
    track, h('div', { class: 'load-line' }, status, pct),
    hint, buttons.length > 0 && h('div', { class: 'row' }, buttons),
    h('div', { class: 'small-print', text: c.small_print }));
  root.append(el);

  // Any input counts as "watching" for stall99. Wiggle takes pointer travel, or alternating arrow keys.
  let last = null;
  let lastKey = '';
  const onMove = e => {
    const travel = last && last.id === e.pointerId ? Math.hypot(e.clientX - last.x, e.clientY - last.y) : 0;
    if (travel > 0 && travel < 3) return; // desk bumps and sensor jitter
    bar.disturb();
    bar.move(Math.min(80, travel));
    last = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onDown = e => { bar.disturb(); last = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
  const onKey = e => {
    bar.disturb();
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.key !== lastKey) { lastKey = e.key; bar.move(T.wiggle_key_px); }
  };
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerdown', onDown);
  document.addEventListener('keydown', onKey);
  if (mode === 'wiggle') document.body.classList.add('no-touch-gestures');

  const jokes = ctx.rng.shuffle(ctx.lists[trap.params.list]);
  let prev = 0;
  let clock = 0;
  let shownPct = -1;
  let raf = requestAnimationFrame(function frame(t) {
    const dt = prev ? Math.min(100, t - prev) : 0; // a paused or hidden tab doesn't count
    prev = t;
    clock += dt;
    bar.tick(dt);
    const p = Math.floor(bar.progress * 100);
    fillEl.style.width = `${bar.progress * 100}%`;
    if (p !== shownPct) {
      if (p > shownPct && p % 10 === 0) sfx('tick');
      shownPct = p; pct.textContent = `${p}%`; track.setAttribute('aria-valuenow', p);
    }
    const line = mode === 'stall99' && bar.idle > T.idle_ms * 0.4 ? c.nearly : jokes[Math.floor(clock / T.load_status_ms) % jokes.length];
    if (status.textContent !== line) status.textContent = line;
    if (bar.hint && !hint.textContent) hint.textContent = c.hint;
    if (bar.done) { ctx.toast(c.pass_toast); ctx.done(); return; }
    raf = requestAnimationFrame(frame);
  });

  return () => {
    cancelAnimationFrame(raf);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('no-touch-gestures');
    el.remove();
  };
}
