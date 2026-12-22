// A button that runs away from the pointer, inside a bounding box. Rules are in core/flee.js; this moves the element.
//   cornerable: true  -> if it can't get further away (a corner), it gives up and can be clicked.
//   cornerable: false -> it teleports somewhere far instead (never catchable by pointer).
// Returns { destroy, isArmed, isCornered, jump, push }.
import { sfx } from './audio.js';
import { clampInside, inCorner, jumpAway, stepFlee } from './core/flee.js';

export function makeFleer(btn, { getBounds, tunables, rng, cornerable, fixed = false, touchDelayMs = 0, onTouchDown }) {
  const dist = tunables.flee_distance_px;
  const step = tunables.flee_step_px;
  btn.style.transition = `left ${tunables.flee_transition_ms}ms, top ${tunables.flee_transition_ms}ms`;
  let cornered = false;
  let escapedOnce = false; // it starts life in a corner (top-right X), so the first time it's trapped it escapes anyway
  let armed = false;
  let detached = !fixed;

  const me = () => {
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  };
  const setCornered = on => { if (on && !cornered) sfx('cornered'); cornered = on; btn.classList.toggle('cornered', on); };

  function place(x, y, c) {
    sfx('whoosh');
    if (!detached) {
      // First move of a button sitting in normal flow: pin it where it is, then animate.
      btn.style.position = 'fixed';
      btn.style.left = `${c.x - c.w / 2}px`;
      btn.style.top = `${c.y - c.h / 2}px`;
      btn.style.zIndex = 120;
      void btn.offsetWidth;
      detached = true;
    }
    if (fixed) {
      btn.style.left = `${x - c.w / 2}px`;
      btn.style.top = `${y - c.h / 2}px`;
    } else {
      const parent = btn.offsetParent.getBoundingClientRect();
      btn.style.left = `${x - c.w / 2 - parent.left - btn.offsetParent.clientLeft}px`;
      btn.style.top = `${y - c.h / 2 - parent.top - btn.offsetParent.clientTop}px`;
      btn.style.right = 'auto';
    }
  }

  function jump(px, py) {
    const c = me();
    const t = jumpAway(c, px, py, getBounds(), dist, rng);
    place(t.x, t.y, c);
    setCornered(false);
    escapedOnce = true;
  }

  function flee(px, py) {
    const c = me();
    const t = stepFlee(c, px, py, getBounds(), { dist, step });
    if (!t) { if (cornered) setCornered(false); return; }
    if (cornered) return;
    if (!t.stuck) { escapedOnce = true; place(t.x, t.y, c); }
    else if (cornerable && escapedOnce) setCornered(true);
    else jump(px, py);
  }

  // Keyboard herding: the arrow keys shove it one step. Two walls at once = cornered.
  // Tracks its own target, so key repeat doesn't read a half-finished slide.
  let target = null;
  function push(dx, dy) {
    const c = me();
    if (!escapedOnce) { jump(c.x, c.y); target = null; return; }
    const b = getBounds();
    const from = target || c;
    target = clampInside(c, b, from.x + dx * step, from.y + dy * step);
    place(target.x, target.y, c);
    setCornered(inCorner({ ...c, ...target }, b));
  }

  let touchTimer = 0;
  const onMove = e => { if (e.pointerType !== 'touch') { target = null; flee(e.clientX, e.clientY); } };
  const onDown = e => {
    if (e.pointerType === 'touch' && onTouchDown && onTouchDown(e)) return;
    armed = false;
    target = null;
    if (e.pointerType === 'touch' && touchDelayMs) {
      const { clientX: x, clientY: y } = e;
      clearTimeout(touchTimer);
      touchTimer = setTimeout(() => flee(x, y), touchDelayMs);
    } else {
      flee(e.clientX, e.clientY);
    }
    // Only a pointer press that starts on a cornered button counts as a real press.
    armed = cornered && btn.contains(e.target);
  };
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerdown', onDown, true);

  return {
    isArmed: () => armed,
    isCornered: () => cornered,
    jump: (px, py) => { target = null; jump(px, py); },
    push,
    destroy() {
      clearTimeout(touchTimer);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown, true);
    },
  };
}
