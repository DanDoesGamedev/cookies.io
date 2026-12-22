// Rules for the popup that multiplies. No DOM, so tests and the balance sim can play it.
// Closing one popup opens `multiply` more, up to `cap` on screen. Closing alone can never clear them.
// After `linkAfter` closes, exactly one open popup carries the real unsubscribe link, which clears them all.
export function makePopups({ multiply, cap, linkAfter, rng }) {
  let nextId = 0;
  let closes = 0;
  let real = null; // id of the popup with the real link
  const open = [];
  const spawn = gen => {
    const p = { id: nextId++, gen };
    open.push(p);
    return p;
  };
  spawn(0);

  return {
    open,
    get real() { return real; },
    close(id) {
      const at = open.findIndex(p => p.id === id);
      if (at < 0) return [];
      const [gone] = open.splice(at, 1);
      closes++;
      const born = [];
      while (born.length < multiply && open.length < cap) born.push(spawn(gone.gen + 1));
      if (closes >= linkAfter && (real === null || real === gone.id)) real = rng.pick(born.length ? born : open).id;
      return born;
    },
    // True when that link was the real one: everything closes.
    unsubscribe(id) {
      if (id !== real) return false;
      open.length = 0;
      return true;
    },
  };
}
