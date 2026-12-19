/* actx.js - one shared AudioContext (browsers need a user gesture first).
 * API: getCtx() -> AudioContext|null, unlock() (call from a gesture), onUnlock(fn)
 *      voiceBus / sfxBus : GainNodes (created lazily), setBusVolume('voice'|'sfx', v)
 */
let ctx = null; const vols = { voice: 1, sfx: 0.7 }; const buses = {};
const waiters = [];
export function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    for (const k of ['voice', 'sfx']) { buses[k] = ctx.createGain(); buses[k].gain.value = vols[k]; buses[k].connect(ctx.destination); }
  }
  return ctx;
}
export function bus(name) { getCtx(); return buses[name]; }
export function setBusVolume(name, v) { vols[name] = v; if (buses[name]) buses[name].gain.value = v; }
export function unlock() {
  const c = getCtx(); if (!c) return;
  if (c.state === 'suspended') c.resume().then(() => waiters.splice(0).forEach((f) => f()));
  else waiters.splice(0).forEach((f) => f());
}
export function onUnlock(fn) { waiters.push(fn); }
for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true, passive: true });
