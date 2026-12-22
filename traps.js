// Trap components. One function per trap `type`; each trap row in data/traps.json picks one.
// Signature: (root, trap, ctx) => cleanup. Call ctx.done() when the player escapes.
// ctx = { tunables, lists, toast, touch, rng, vars, done }. Random rolls use ctx.rng (seeded), never Math.random.

import { h, isKeyboardClick, shake, template } from './dom.js';
import { makeFleer } from './flee.js';
import { newsletter } from './traps/newsletter.js';
import { form } from './traps/form.js';
import { chat } from './traps/chat.js';
import { loader } from './traps/loader.js';

const pick = (copy, key, touch) => (touch && copy[`${key}_touch`]) || copy[key];

// ---------- banner: consent banner with toggles ----------
function banner(root, trap, ctx) {
  const c = trap.copy;
  const p = trap.params || {};
  const id = `t-${trap.id}`;
  const cleanups = [];

  const names = ctx.lists[p.list] || [];
  const toggles = Array.from({ length: p.toggles || 0 }, (_, i) => {
    const base = names[i % names.length] || `Partner ${i + 1}`;
    const name = i >= names.length ? `${base} #${Math.floor(i / names.length) + 1}` : base;
    const input = h('input', { type: 'checkbox', role: 'switch', checked: true, 'aria-label': name });
    return { name, input, row: h('label', { class: 'toggle' }, h('span', { text: name }), input) };
  });
  const master = h('input', { type: 'checkbox', role: 'switch', checked: true, 'aria-label': c.master });

  const accept = h('button', { class: 'btn btn-primary', text: c.accept });
  const save = c.save ? h('button', { class: 'btn btn-quiet save', text: c.save, disabled: true }) : null;
  const reject = c.reject ? h('button', { class: 'btn btn-quiet reject', text: c.reject }) : null;

  const el = h('div', { class: 'trap banner', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
    h('h2', { id, text: c.title }),
    h('p', { text: c.body }),
    c.small_print && h('div', { class: 'small-print', text: pick(c, 'small_print', ctx.touch) }),
    toggles.length > 0 && h('div', { class: 'toggles' },
      toggles.map(t => t.row),
      h('label', { class: 'toggle master' }, h('span', { text: c.master }), master)),
    h('div', { class: 'row' }, accept, save, reject),
  );
  root.append(el);

  const allOff = () => toggles.every(t => !t.input.checked);
  const sync = () => { if (save) save.disabled = !allOff(); };

  // Every Nth switch the player turns off, a random partner switches itself back on.
  let offCount = 0;
  for (const t of toggles) {
    t.input.addEventListener('change', () => {
      if (t.input.checked) { sync(); return; }
      offCount++;
      if (offCount % ctx.tunables.toggle_relapse_every === 0) {
        const others = toggles.filter(o => o !== t && !o.input.checked);
        if (others.length) {
          const back = ctx.rng.pick(others);
          back.input.checked = true;
          ctx.toast(template(c.relapse_toast, { name: back.name }));
        }
      }
      sync();
    });
  }
  master.addEventListener('change', () => {
    for (const t of toggles) t.input.checked = master.checked;
    sync();
  });

  accept.addEventListener('click', () => {
    ctx.toast(c.accept_toast);
    for (const t of toggles) t.input.checked = true;
    master.checked = true;
    offCount = 0;
    sync();
    shake(el);
  });
  save?.addEventListener('click', () => { if (allOff()) ctx.done(); });

  if (trap.trick === 'reject_runs') cleanups.push(rejectRuns(reject, c, ctx));

  return () => { cleanups.forEach(f => f()); el.remove(); };
}

// ---------- popup: ad whose close button runs away ----------
function popup(root, trap, ctx) {
  const c = trap.copy;
  const p = trap.params || {};
  const id = `t-${trap.id}`;
  const x = h('button', { class: 'x', 'aria-label': `${c.close_label}. It runs away: push it into a corner with the arrow keys, then press Enter.`, text: '✕' });
  const cta = h('button', { class: 'btn btn-primary', text: c.cta });
  const el = h('div', { class: 'trap popup', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id,
                        style: { '--w': `${p.width}px`, '--h': `${p.height}px` } },
    x,
    h('h2', { id, text: c.title }),
    h('p', { text: c.body }),
    cta,
    h('div', { class: 'small-print', text: pick(c, 'small_print', ctx.touch) }),
  );
  root.append(el);

  const fleer = makeFleer(x, {
    getBounds: () => {
      const r = el.getBoundingClientRect();
      const b = 4; // dashed border
      return { left: r.left + b, top: r.top + b, right: r.right - b, bottom: r.bottom - b };
    },
    tunables: ctx.tunables,
    rng: ctx.rng,
    cornerable: true,
  });

  x.addEventListener('click', e => {
    if (isKeyboardClick(e)) {
      if (fleer.isCornered()) { ctx.done(); return; }
      ctx.toast(c.keyboard_toast);
      const r = x.getBoundingClientRect();
      fleer.jump(r.left, r.top);
      return;
    }
    if (fleer.isArmed()) ctx.done();
  });
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  x.addEventListener('keydown', e => {
    if (!ARROWS[e.key]) return;
    e.preventDefault();
    fleer.push(...ARROWS[e.key]);
  });
  cta.addEventListener('click', () => { ctx.toast(c.cta_toast); shake(el); });

  return () => { fleer.destroy(); el.remove(); };
}

// ---------- captcha: never passes, except via the audio link ----------
function captcha(root, trap, ctx) {
  const c = trap.copy;
  const p = trap.params;
  const id = `t-${trap.id}`;
  let promptIdx = 0;

  const promptEl = h('b');
  const err = h('div', { class: 'err', 'aria-live': 'polite' });
  const grid = h('div', { class: 'grid' });
  const verify = h('button', { class: 'btn btn-primary', text: c.verify });
  const audio = h('button', { class: 'audio-link', text: c.audio_link });
  const el = h('div', { class: 'trap captcha', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
    h('div', { class: 'prompt' }, h('span', { id, text: c.title }), promptEl),
    grid, err,
    h('div', { class: 'foot' }, audio, verify),
  );
  root.append(el);

  function deal() {
    promptEl.textContent = p.prompts[promptIdx % p.prompts.length];
    grid.replaceChildren(...ctx.rng.shuffle(p.tiles).slice(0, 9).map(t => {
      const b = h('button', { class: 'tile', 'aria-pressed': 'false', text: t });
      b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'));
      return b;
    }));
  }
  deal();

  verify.addEventListener('click', () => {
    verify.disabled = true;
    err.textContent = '';
    setTimeout(() => {
      verify.disabled = false;
      err.textContent = c.fail;
      promptIdx++;
      deal();
    }, ctx.tunables.captcha_fail_ms);
  });

  audio.addEventListener('click', () => {
    const said = h('button', { class: 'btn btn-primary', text: c.audio_button });
    said.addEventListener('click', () => { ctx.toast(c.pass_toast); ctx.done(); });
    el.replaceChildren(h('div', { class: 'audio' },
      h('h2', { id, text: c.audio_link }),
      h('p', { text: c.audio_body }),
      said));
    said.focus();
  });

  return () => el.remove();
}

// 'Reject' runs from the pointer and can't be cornered.
// Desktop trick: Tab to it and press Enter. Touch trick: hold one finger down, tap it with a second.
function rejectRuns(btn, c, ctx) {
  const touches = new Map();
  const track = e => { if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const untrack = e => touches.delete(e.pointerId);
  document.addEventListener('pointerdown', track, true);
  document.addEventListener('pointerup', untrack, true);
  document.addEventListener('pointercancel', untrack, true);
  document.body.classList.add('no-touch-gestures'); // stop two fingers from pinch-zooming

  const slack = ctx.tunables.two_finger_slack_px;
  const onTouchDown = () => {
    if (touches.size < 2) return false;
    const r = btn.getBoundingClientRect();
    const hit = [...touches.values()].some(t => t.x > r.left - slack && t.x < r.right + slack && t.y > r.top - slack && t.y < r.bottom + slack);
    if (hit) ctx.done();
    return hit;
  };

  const fleer = makeFleer(btn, {
    getBounds: () => ({ left: 0, top: 60, right: innerWidth, bottom: innerHeight }),
    tunables: ctx.tunables,
    rng: ctx.rng,
    cornerable: false,
    fixed: true,
    touchDelayMs: ctx.tunables.touch_flee_delay_ms,
    onTouchDown,
  });

  btn.addEventListener('click', e => {
    if (isKeyboardClick(e)) { ctx.done(); return; }
    ctx.toast(c.reject_toast);
    const r = btn.getBoundingClientRect();
    fleer.jump(r.left, r.top);
  });

  return () => {
    fleer.destroy();
    document.removeEventListener('pointerdown', track, true);
    document.removeEventListener('pointerup', untrack, true);
    document.removeEventListener('pointercancel', untrack, true);
    document.body.classList.remove('no-touch-gestures');
    btn.remove();
  };
}

export const TRAP_TYPES = { banner, popup, captcha, newsletter, form, chat, loader };
export const TRICKS = { banner: ['master_toggle', 'reject_runs'], popup: ['corner_the_x'], captcha: ['audio_link'], newsletter: ['real_unsubscribe'], form: ['grey_link'], chat: ['magic_phrase'], loader: ['do_opposite', 'look_away', 'wiggle'] };
