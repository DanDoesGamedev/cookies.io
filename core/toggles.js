// The switch wall: every `every`-th one the player turns off, another that was off comes back on. No DOM.
export function makeToggles(count, every, rng) {
  const on = Array(count).fill(true);
  let offs = 0;
  return {
    on,
    allOff: () => on.every(v => !v),
    // Returns the index that switched itself back on, or -1.
    set(i, value) {
      on[i] = value;
      if (value || ++offs % every) return -1;
      const others = on.flatMap((v, k) => (!v && k !== i ? [k] : []));
      if (!others.length) return -1;
      const back = rng.pick(others);
      on[back] = true;
      return back;
    },
    all(value) { on.fill(value); if (value) offs = 0; },
  };
}
