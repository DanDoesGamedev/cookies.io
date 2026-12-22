// Unsubscribe maze. Trick `grey_link`: the loud buttons go round in circles, the quiet grey link leaves.
import { h, fill, shake } from '../dom.js';
import { makeMaze } from '../core/maze.js';

export function form(root, trap, ctx) {
  const c = trap.copy;
  const maze = makeMaze(trap.params.steps);
  const id = `t-${trap.id}`;
  const el = h('div', { class: 'trap form', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id });
  root.append(el);

  function render() {
    const s = maze.step;
    let reason = false;
    const err = h('div', { class: 'err', 'aria-live': 'polite' });
    const press = b => {
      if (b.needs_reason && !reason) { err.textContent = c.reason_error; shake(el); return; }
      if (b.toast) ctx.toast(b.toast);
      if (maze.press(b.go)) { ctx.toast(c.pass_toast); ctx.done(); return; }
      render();
    };
    // Same button, same meaning, new place: only the order is shuffled.
    const buttons = ctx.rng.shuffle(s.buttons.filter(b => b.style !== 'link'));
    const links = s.buttons.filter(b => b.style === 'link');
    const heading = h('h2', { id, tabindex: '-1', text: s.title });
    fill(el,
      h('div', { class: 'steps', text: c.progress.replace('{n}', maze.index + 1 + maze.loops * trap.params.steps.length) }),
      heading,
      h('p', { text: maze.loops && s.body_again ? s.body_again : s.body }),
      s.reasons && h('fieldset', {}, h('legend', { text: c.reason_legend }),
        ctx.rng.shuffle(s.reasons).map(r => h('label', {}, h('input', { type: 'radio', name: id, onchange: () => { reason = true; err.textContent = ''; } }), h('span', { text: r })))),
      err,
      h('div', { class: 'stack' }, buttons.map(b => h('button', { class: `btn btn-${b.style}`, text: b.label, onclick: () => press(b) }))),
      links.map(b => h('button', { class: 'text-link small-print', text: b.label, 'data-go': b.go, onclick: () => press(b) })));
    heading.focus({ preventScroll: true });
  }
  render();
  return () => el.remove();
}
