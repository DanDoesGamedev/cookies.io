// Sound effects, synthesised from data/sounds.json. No audio files, nothing to download.
// Row: { wave, vol, notes: [[start ms, length ms, from Hz, to Hz]], gap_ms }. wave "noise" ignores Hz.
let ctx = null;
let rows = {};
let volume = 1;
const last = {};

export const initAudio = sounds => { rows = sounds; };
export const setVolume = v => { volume = v; };

let noise = null;
function noiseBuffer() {
  if (noise) return noise;
  noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

export function sfx(id) {
  const row = rows[id];
  if (!row || !volume) return;
  const now = performance.now();
  if (now - (last[id] || -1e9) < (row.gap_ms || 40)) return; // no machine-gunning
  last[id] = now;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume(); // browsers wait for the first tap or key
    for (const [start, len, from, to] of row.notes) {
      const t = ctx.currentTime + start / 1000, end = t + len / 1000;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(row.vol * volume, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      gain.connect(ctx.destination);
      let src;
      if (row.wave === 'noise') {
        src = ctx.createBufferSource();
        src.buffer = noiseBuffer();
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(from, t);
        f.frequency.exponentialRampToValueAtTime(to || from, end);
        src.connect(f).connect(gain);
      } else {
        src = ctx.createOscillator();
        src.type = row.wave;
        src.frequency.setValueAtTime(from, t);
        src.frequency.exponentialRampToValueAtTime(to || from, end);
        src.connect(gain);
      }
      src.start(t);
      src.stop(end + 0.02);
    }
  } catch { /* no audio on this device is fine */ }
}
