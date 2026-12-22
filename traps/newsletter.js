// Newsletter popup that multiplies. Trick `real_unsubscribe`: one popup's footer link is honest; it closes them all.
// Real <dialog>s, opened with show() rather than showModal(): a modal would lock out the hub's pause menu.
import { h, shake } from '../dom.js';
import { sfx } from '../audio.js';
import { makePopups } from '../core/popups.js';

export function newsletter(root, trap, ctx) {
  const c = trap.copy;
  const p = trap.params;
  const T = ctx.tunables;
  const game = makePopups({ multiply: T.popup_multiply, cap: T.popup_cap, linkAfter: p.link_after, rng: ctx.rng });
  const els = new Map(); // popup id -> { el, link }
  let z = 0;
  const raise = el => { el.style.zIndex = 110 + ++z; };

  function label() {
    for (const [id, { link, decoy }] of els) link.textContent = id === game.real ? c.real_link : decoy;
  }

  function show(pop) {
    const v = c.variants[pop.id % c.variants.length];
    const decoy = c.decoys[pop.id % c.decoys.length];
    const titleId = `t-${trap.id}-${pop.id}`;
    const link = h('button', { class: 'text-link', text: decoy });
    const x = h('button', { class: 'x', 'aria-label': 'Close this popup', text: '✕' });
    const cta = h('button', { class: 'btn btn-primary', text: v.cta });
    const el = h('dialog', { class: 'trap newsletter', 'aria-labelledby': titleId, style: { '--w': `${Math.round(p.width * T.popup_shrink ** pop.gen)}px` } },
      x, h('h2', { id: titleId, text: v.title }), h('p', { text: v.body }), cta,
      h('div', { class: 'small-print' }, h('span', { text: c.small_print }), link));
    els.set(pop.id, { el, link, decoy });
    root.append(el);
    el.show();
    sfx('pop');
    const r = { width: el.offsetWidth, height: el.offsetHeight }; // not the rect: it's mid pop-in
    const top = 60; // clear of the menu button
    const spare = { x: Math.max(0, innerWidth - r.width - 12), y: Math.max(0, innerHeight - r.height - top - 12) };
    const first = pop.id === 0;
    el.style.left = `${6 + spare.x * (first ? 0.5 : ctx.rng.next())}px`;
    el.style.top = `${top + spare.y * (first ? 0.4 : ctx.rng.next())}px`;
    raise(el);

    el.addEventListener('pointerdown', () => raise(el));
    el.addEventListener('focusin', () => raise(el));
    cta.addEventListener('click', () => { ctx.toast(c.cta_toast); shake(el); });
    x.addEventListener('click', () => {
      const born = game.close(pop.id);
      els.delete(pop.id);
      el.remove();
      born.forEach(show);
      label();
      if (!born.length) [...els.values()].at(-1)?.el.querySelector('.x').focus();
    });
    link.addEventListener('click', () => {
      if (game.unsubscribe(pop.id)) { ctx.toast(c.pass_toast); ctx.done(); return; }
      ctx.toast(c.decoy_toast);
      shake(el);
    });
  }
  game.open.slice().forEach(show);

  return () => { for (const { el } of els.values()) el.remove(); els.clear(); };
}
