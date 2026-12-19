/* sfx.js - synthesised sound effects (Web Audio, no files).
 * API (object `sfx`): tick() tock() chime() bell() cuckoo() pop() correct(streak) wrong()
 *      fanfare() whoosh() sparkle() setVolume(v 0..1)
 */
import { getCtx, bus, setBusVolume } from './actx.js';
function tone(freq, t0, dur, { type = 'sine', gain = 0.3, slideTo = null, attack = 0.005 } = {}) {
  const c = getCtx(); if (!c || c.state !== 'running') return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; const t = c.currentTime + t0;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus('sfx')); o.start(t); o.stop(t + dur + 0.05);
}
function noise(t0, dur, { gain = 0.2, from = 800, to = 3000 } = {}) {
  const c = getCtx(); if (!c || c.state !== 'running') return;
  const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; const t = c.currentTime + t0;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus('sfx')); s.start(t);
}
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];
export const sfx = {
  tick() { tone(1800, 0, 0.03, { type: 'square', gain: 0.05 }); },
  tock() { tone(420, 0, 0.09, { type: 'triangle', gain: 0.22, slideTo: 300 }); },
  chime() { tone(880, 0, 0.7, { gain: 0.2 }); tone(1318.5, 0.0, 0.7, { gain: 0.1 }); },
  bell() { [0, 0.28].forEach((d) => { tone(660, d, 0.9, { gain: 0.22 }); tone(1320, d, 0.6, { gain: 0.08 }); tone(1980, d, 0.4, { gain: 0.04 }); }); },
  cuckoo() { tone(790, 0, 0.18, { gain: 0.25, slideTo: 760 }); tone(630, 0.22, 0.28, { gain: 0.25, slideTo: 600 }); },
  pop() { tone(500, 0, 0.09, { gain: 0.25, slideTo: 1000 }); },
  correct(streak = 0) {
    const s = Math.min(Math.max(streak, 0), 4) * 2;
    tone(PENTA[0 + s % 3] * (1 + Math.min(streak, 5) * 0.06), 0, 0.18, { type: 'triangle', gain: 0.25 });
    tone(PENTA[2 + s % 3] * (1 + Math.min(streak, 5) * 0.06), 0.09, 0.3, { type: 'triangle', gain: 0.25 });
    tone(PENTA[4] * (1 + Math.min(streak, 5) * 0.06), 0.18, 0.4, { gain: 0.15 });
  },
  wrong() { tone(300, 0, 0.35, { type: 'sine', gain: 0.3, slideTo: 130 }); tone(150, 0.02, 0.3, { type: 'triangle', gain: 0.2, slideTo: 90 }); },
  fanfare() { [[523.25, 0], [659.25, 0.14], [783.99, 0.28], [1046.5, 0.42]].forEach(([f, d]) => tone(f, d, 0.3, { type: 'triangle', gain: 0.25 }));
    tone(1046.5, 0.6, 0.9, { type: 'triangle', gain: 0.22 }); tone(1318.5, 0.6, 0.9, { gain: 0.12 }); tone(783.99, 0.6, 0.9, { gain: 0.12 }); },
  whoosh() { noise(0, 0.35, { gain: 0.18, from: 400, to: 3500 }); },
  sparkle() { for (let i = 0; i < 6; i++) tone(1200 + i * 280, i * 0.05, 0.25, { gain: 0.12 }); },
  setVolume(v) { setBusVolume('sfx', v); },
};
export default sfx;
