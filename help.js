// Teaching: the first-visit intro card, the hint button beside every trap, and the How to play dialog.
import { h, fill } from './dom.js';
import { sfx } from './audio.js';

// Shown once, before the very first trap. Calls done() when dismissed.
export function intro(root, copy, done) {
  const btn = h('button', { class: 'btn btn-primary', text: copy.button });
  const el = h('div', { class: 'trap intro', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'intro-title', tabindex: '-1' },
    h('h2', { id: 'intro-title', text: copy.title }),
    copy.body.map(text => h('p', { text })),
    h('div', { class: 'row' }, btn),
    h('div', { class: 'small-print', text: copy.small_print }));
  btn.addEventListener('click', () => { el.remove(); done(); });
  root.append(el);
  el.focus({ preventScroll: true });
  return () => el.remove();
}

// Hint button for one trap: each press reveals the next hint. Nudges by itself after nudgeMs.
export function hintButton(root, { copy, hints, nudgeMs, onUse }) {
  let shown = 0;
  const btn = h('button', { class: 'hint-btn', text: copy.hint_button, 'aria-expanded': 'false' });
  const panel = h('div', { class: 'hint-panel', hidden: true });
  const text = h('p', { role: 'status' });
  const more = h('button', { class: 'text-link', text: copy.hint_more, onclick: () => show(shown + 1) });
  const close = h('button', { class: 'text-link', text: copy.hint_close, onclick: () => { toggle(false); btn.focus(); } });
  fill(panel, text, h('div', { class: 'hint-foot' }, more, close));
  const nudge = setTimeout(() => { btn.textContent = copy.hint_nudge; btn.classList.add('nudge'); }, nudgeMs);

  function toggle(on) { panel.hidden = !on; btn.setAttribute('aria-expanded', on); }
  function show(n) {
    clearTimeout(nudge);
    btn.classList.remove('nudge');
    btn.textContent = copy.hint_button;
    if (n > shown) { sfx('hint'); shown = n; onUse(n); }
    text.textContent = `${shown}/${hints.length}: ${hints[shown - 1]}`;
    more.hidden = shown >= hints.length;
    toggle(true);
  }
  btn.addEventListener('click', () => { if (panel.hidden) show(Math.max(1, shown)); else toggle(false); });
  root.append(btn, panel);
  return () => { clearTimeout(nudge); btn.remove(); panel.remove(); };
}

export function howTo(copy) {
  const btn = h('button', { class: 'btn btn-primary', text: copy.button });
  const el = h('dialog', { class: 'howto', 'aria-labelledby': 'howto-title' },
    h('h2', { id: 'howto-title', text: copy.title }),
    h('dl', {}, copy.rows.map(r => h('div', {}, h('dt', {}, h('span', { 'aria-hidden': 'true', text: r.icon }), ` ${r.title}`), h('dd', { text: r.body })))),
    btn);
  btn.addEventListener('click', () => el.close());
  el.addEventListener('close', () => el.remove());
  document.body.append(el);
  el.showModal();
}
