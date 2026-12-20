/* sky.js - RETIRED. The day-and-night sky is now part of the living scene behind every screen (js/scene.js).
 * createSky() is kept as a thin bridge so old callers keep working: it draws nothing and forwards to the scene.
 *   createSky(containerEl) -> { el:null, setTime(totalMinutes), setEnabled(bool) }
 */
import { scene } from './scene.js';
export function createSky() {
  return { el: null, setTime(t) { scene.setTime(t); }, setEnabled(b) { scene.setDayNight(b); } };
}
export default createSky;
