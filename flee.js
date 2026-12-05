// A button that runs away from the pointer, inside a bounding box.
//   cornerable: true  -> if it can't get further away (a corner), it gives up and can be clicked.
//   cornerable: false -> it teleports somewhere far instead (never catchable by pointer).
// Returns { destroy, isCornered, jump }.

const OFFSETS = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2];

export function makeFleer(btn, { getBounds, tunables, cornerable, fixed = false, touchDelayMs = 0, onTouchDown }) {
  const dist = tunables.flee_distance_px;
  const step = tunables.flee_step_px;
  btn.style.transition = `left ${tunables.flee_transition_ms}ms, top ${tunables.flee_transition_ms}ms`;
  let cornered = false;
  let escapedOnce = false;
  let armed = false;
  let detached = !fixed;

  const centre = () => {
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  };

  function clamp(x, y, c) {
    const b = getBounds();
    const pad = 2;
    return {
      x: Math.min(Math.max(x, b.left + c.w / 2 + pad), b.right - c.w / 2 - pad),
      y: Math.min(Math.max(y, b.top + c.h / 2 + pad), b.bottom - c.h / 2 - pad),
    };
  }

  function place(x, y, c) {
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
    const c = centre();
    const b = getBounds();
    let best = null;
    for (let i = 0; i < 24; i++) {
      const t = clamp(b.left + Math.random() * (b.right - b.left), b.top + Math.random() * (b.bottom - b.top), c);
      const d = Math.hypot(t.x - px, t.y - py);
      if (!best || d > best.d) best = { ...t, d };
      if (d > dist * 2.5) break;
    }
    place(best.x, best.y, c);
  }

  function flee(px, py) {
    const c = centre();
    const d = Math.hypot(c.x - px, c.y - py);
    if (d > dist) {
      if (cornered) { cornered = false; btn.classList.remove('cornered'); }
      return;
    }
    if (cornered) return;
    const base = d < 1 ? 0 : Math.atan2(c.y - py, c.x - px);
    let best = null;
    for (const off of OFFSETS) {
      const a = base + off;
      const t = clamp(c.x + Math.cos(a) * step, c.y + Math.sin(a) * step, c);
      const nd = Math.hypot(t.x - px, t.y - py);
      if (!best || nd > best.nd + 0.5) best = { ...t, nd };
    }
    if (best.nd < d + 4) {
      // It starts life in a corner (top-right X), so the first time it's trapped it escapes anyway.
      if (cornerable && escapedOnce) { cornered = true; btn.classList.add('cornered'); return; }
      escapedOnce = true;
      jump(px, py);
      return;
    }
    escapedOnce = true;
    place(best.x, best.y, c);
  }

  let touchTimer = 0;
  const onMove = e => { if (e.pointerType !== 'touch') flee(e.clientX, e.clientY); };
  const onDown = e => {
    if (e.pointerType === 'touch' && onTouchDown && onTouchDown(e)) return;
    armed = false;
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
    jump,
    destroy() {
      clearTimeout(touchTimer);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown, true);
    },
  };
}
