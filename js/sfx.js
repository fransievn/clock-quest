/* sfx.js - synthesised sound effects (Web Audio, no files), voiced as soft wooden marimba taps, tiny seashell chimes and a warm owl hoot.
 * Nothing is longer than 1.2 s; everything goes through the 'sfx' bus, so the effects volume applies (and the mute control).
 * API (object `sfx`): tick() tock() chime() bell() cuckoo() pop() correct(streak) wrong() fanfare() whoosh() sparkle()
 *      hoot()  warm owl hoot            note(i)  i-th note (0..) of a pentatonic scale, bell-like (stars)      shell()  a shell pops open
 *      puff()  cloud puff               sail()  boat whoosh                                                    land()  sticker lands
 *      setVolume(v 0..1)
 * tick = barely-there wood tap (every minute), tock = marimba note (every 5 minutes), chime = brighter note (quarters), bell = shell chime (hour).
 */
import { getCtx, bus, setBusVolume } from './actx.js';
const ok = () => { const c = getCtx(); return c && c.state === 'running' ? c : null; };
function tone(freq, t0, dur, { type = 'sine', gain = 0.3, slideTo = null, attack = 0.004 } = {}) {
  const c = ok(); if (!c) return;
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
  const c = ok(); if (!c) return;
  const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; const t = c.currentTime + t0;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus('sfx')); s.start(t);
}
// marimba bar: a soft fundamental plus a quick, higher overtone (about 4x), short wooden decay
function mallet(freq, t0 = 0, { gain = 0.26, dur = 0.5 } = {}) {
  tone(freq, t0, dur, { gain, attack: 0.003 });
  tone(freq * 4, t0, dur * 0.22, { gain: gain * 0.28, attack: 0.002 });
}
// seashell chime: glassy partials, longer ring
function shellChime(freq, t0 = 0, { gain = 0.14, dur = 0.9 } = {}) {
  tone(freq, t0, dur, { gain, attack: 0.006 });
  tone(freq * 2.76, t0, dur * 0.5, { gain: gain * 0.35, attack: 0.004 });
  tone(freq * 5.4, t0, dur * 0.25, { gain: gain * 0.12, attack: 0.003 });
}
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];   // C major pentatonic-ish (C D E G A C D E)
export const sfx = {
  tick() { tone(1500, 0, 0.025, { gain: 0.035 }); },
  tock() { mallet(SCALE[3], 0, { gain: 0.2, dur: 0.32 }); },
  chime() { mallet(SCALE[5], 0, { gain: 0.24, dur: 0.5 }); shellChime(SCALE[7], 0.02, { gain: 0.08, dur: 0.6 }); },
  bell() { shellChime(1318.5, 0, { gain: 0.16, dur: 1.0 }); shellChime(1760, 0.16, { gain: 0.12, dur: 0.9 }); mallet(SCALE[2], 0, { gain: 0.14, dur: 0.5 }); },
  cuckoo() { tone(790, 0, 0.16, { type: 'triangle', gain: 0.2, slideTo: 760 }); tone(630, 0.2, 0.26, { type: 'triangle', gain: 0.2, slideTo: 600 }); },
  pop() { tone(420, 0, 0.07, { gain: 0.16, slideTo: 760 }); noise(0, 0.04, { gain: 0.03, from: 1500, to: 3000 }); },
  correct(streak = 0) {
    const s = Math.min(Math.max(streak, 0), 4), k = 1 + Math.min(streak, 5) * 0.04;
    mallet(SCALE[(s) % 3] * k, 0, { gain: 0.24, dur: 0.3 }); mallet(SCALE[(s) % 3 + 2] * k, 0.1, { gain: 0.24, dur: 0.35 }); shellChime(SCALE[5] * k, 0.2, { gain: 0.1, dur: 0.7 });
  },
  wrong() { mallet(330, 0, { gain: 0.2, dur: 0.35 }); mallet(262, 0.16, { gain: 0.18, dur: 0.45 }); },
  fanfare() { [0, 2, 3, 5].forEach((n, i) => mallet(SCALE[n], i * 0.12, { gain: 0.22, dur: 0.4 })); shellChime(SCALE[7], 0.5, { gain: 0.12, dur: 0.7 }); mallet(SCALE[5], 0.5, { gain: 0.16, dur: 0.7 }); },
  whoosh() { noise(0, 0.32, { gain: 0.09, from: 500, to: 3000 }); },
  sparkle() { for (let i = 0; i < 6; i++) shellChime(1100 + i * 230, i * 0.06, { gain: 0.07, dur: 0.35 }); },
  hoot() { tone(420, 0, 0.32, { gain: 0.2, slideTo: 340, attack: 0.05 }); tone(840, 0, 0.22, { gain: 0.04, slideTo: 680, attack: 0.05 }); tone(430, 0.36, 0.46, { gain: 0.2, slideTo: 330, attack: 0.05 }); },
  note(i = 0) { shellChime(SCALE[((i % 8) + 8) % 8] * 2, 0, { gain: 0.12, dur: 0.7 }); },
  shell() { noise(0, 0.05, { gain: 0.05, from: 1200, to: 2500 }); shellChime(1568, 0.03, { gain: 0.12, dur: 0.6 }); },
  puff() { noise(0, 0.18, { gain: 0.06, from: 300, to: 900 }); tone(300, 0, 0.12, { gain: 0.06, slideTo: 200 }); },
  sail() { noise(0, 0.5, { gain: 0.06, from: 400, to: 1400 }); mallet(SCALE[1], 0.05, { gain: 0.1, dur: 0.3 }); },
  land() { tone(180, 0, 0.1, { gain: 0.2, slideTo: 90 }); shellChime(1568, 0.06, { gain: 0.1, dur: 0.5 }); },
  setVolume(v) { setBusVolume('sfx', v); },
};
export default sfx;
