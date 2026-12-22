// Geometry of a button that runs away. No DOM, so the balance sim can chase it too.
// me = { x, y, w, h } with x/y the button's centre; b = { left, top, right, bottom } it must stay inside.
const PAD = 2;
const OFFSETS = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2];

export const clampInside = (me, b, x, y) => ({
  x: Math.min(Math.max(x, b.left + me.w / 2 + PAD), b.right - me.w / 2 - PAD),
  y: Math.min(Math.max(y, b.top + me.h / 2 + PAD), b.bottom - me.h / 2 - PAD),
});

export function inCorner(me, b) {
  const near = (v, wall) => Math.abs(v - wall) < 1.5;
  return (near(me.x - me.w / 2 - PAD, b.left) || near(me.x + me.w / 2 + PAD, b.right))
    && (near(me.y - me.h / 2 - PAD, b.top) || near(me.y + me.h / 2 + PAD, b.bottom));
}

// Best of a few random spots, far from the pointer.
export function jumpAway(me, px, py, b, dist, rng) {
  let best = null;
  for (let i = 0; i < 24; i++) {
    const t = clampInside(me, b, b.left + rng.next() * (b.right - b.left), b.top + rng.next() * (b.bottom - b.top));
    const d = Math.hypot(t.x - px, t.y - py);
    if (!best || d > best.d) best = { ...t, d };
    if (d > dist * 2.5) break;
  }
  return best;
}

// One reaction to the pointer: null (too far away to care), { x, y } to run to, or { stuck: true } (nowhere further to go).
export function stepFlee(me, px, py, b, { dist, step }) {
  const d = Math.hypot(me.x - px, me.y - py);
  if (d > dist) return null;
  const base = d < 1 ? 0 : Math.atan2(me.y - py, me.x - px);
  let best = null;
  for (const off of OFFSETS) {
    const t = clampInside(me, b, me.x + Math.cos(base + off) * step, me.y + Math.sin(base + off) * step);
    const nd = Math.hypot(t.x - px, t.y - py);
    if (!best || nd > best.nd + 0.5) best = { ...t, nd };
  }
  return best.nd < d + 4 ? { stuck: true } : best;
}
