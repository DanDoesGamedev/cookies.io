// The unsubscribe maze is data: steps with buttons, and each button says where it goes.
//   go: "next" | "restart" | "exit" | a step id
// No DOM, so tests can walk every path.
export function makeMaze(steps) {
  let at = 0;
  let loops = 0;
  return {
    get step() { return steps[at]; },
    get index() { return at; },
    get loops() { return loops; },
    // Returns true when that button was the way out.
    press(go) {
      if (go === 'exit') return true;
      if (go === 'restart') { at = 0; loops++; }
      else at = go === 'next' ? at + 1 : steps.findIndex(s => s.id === go);
      return false;
    },
  };
}

// Fewest clicks from the first step to the exit (a required reason counts as one click).
export function shortestEscape(steps) {
  const indexOf = (go, i) => (go === 'next' ? i + 1 : go === 'restart' ? 0 : steps.findIndex(s => s.id === go));
  const best = new Map([[0, 0]]);
  const queue = [0];
  let exit = Infinity;
  while (queue.length) {
    const i = queue.shift();
    for (const b of steps[i].buttons) {
      const cost = best.get(i) + 1 + (steps[i].reasons && b.needs_reason ? 1 : 0);
      if (b.go === 'exit') { exit = Math.min(exit, cost); continue; }
      const j = indexOf(b.go, i);
      if (!(best.get(j) <= cost)) { best.set(j, cost); queue.push(j); }
    }
  }
  return exit;
}
