// Loading bars that lie. One rule set per mode, no DOM. progress runs 0..1; tick(dt) and the inputs move it.
//   reverse  drains by itself; pressing "stop" is what fills it, "faster" drains it more
//   stall99  races to 99%, then only finishes if nobody touches anything for idle_ms
//   wiggle   only moves while the player moves (pointer travel in px, or left/right key swaps)
export function makeLoader(mode, T) {
  let progress = mode === 'reverse' ? 0.5 : 0;
  let idle = 0;
  let elapsed = 0;
  const clamp = v => Math.min(1, Math.max(0, v));
  return {
    get progress() { return progress; },
    get done() { return progress >= 1; },
    get idle() { return idle; },
    // Time to spell the trick out: never leave a player staring for longer than this.
    get hint() { return elapsed >= T.fake_load_ms * 3; },
    tick(dt) {
      if (progress >= 1) return;
      elapsed += dt;
      if (mode === 'reverse') progress = clamp(progress - dt / T.fake_load_ms * T.load_drain);
      if (mode === 'wiggle') progress = clamp(progress - dt / T.fake_load_ms * T.wiggle_decay);
      if (mode === 'stall99') {
        if (progress < 0.99) progress = Math.min(0.99, progress + dt / T.fake_load_ms);
        else { idle += dt; if (idle >= T.idle_ms) progress = 1; }
      }
    },
    press(which) { // reverse mode's buttons
      if (mode === 'reverse' && progress < 1) progress = clamp(progress + (which === 'stop' ? T.load_push : -T.load_push));
    },
    move(px) { // wiggle mode
      if (mode === 'wiggle' && progress < 1) progress = clamp(progress + px / T.wiggle_px);
    },
    disturb() { if (progress < 1) idle = 0; },
  };
}
