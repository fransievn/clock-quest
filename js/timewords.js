/* timewords.js - pure (no DOM): time -> clip ids and display words.
 * API:
 *   speak(lang, style, h12, m)  -> [{clip, role}]   lang 'en'|'af', style 'clock'|'digital', role 'minute'|'hour'|'both'
 *   words(lang, style, h12, m, clipsIndex) -> [{text, role, clip}]
 *   buildIndex(clipsJson) -> index usable by words()  (accepts the parsed audio/clips.json or an array of clips)
 *   hourHandPosition(lang, style, h12, m) -> {h12, m} the position the short hand should glow/point for
 */
export function buildIndex(json) {
  const arr = Array.isArray(json) ? json : (json && json.clips) || [];
  const idx = { en: {}, af: {} };
  for (const c of arr) (idx[c.lang] || (idx[c.lang] = {}))[c.id] = c;
  return idx;
}
const two = (n) => String(n).padStart(2, '0');
export function speak(lang, style, h12, m) {
  const next = (h12 % 12) + 1;
  if (m === 0) return [{ clip: 'oclock_' + h12, role: 'both' }];
  if (style === 'digital') return [{ clip: 'hs_' + h12, role: 'hour' }, { clip: 'm_' + two(m), role: 'minute' }];
  if (m <= 30) {
    const hr = (lang === 'af' && m === 30) ? next : h12;
    return [{ clip: 'past_' + m, role: 'minute' }, { clip: 'h_' + hr, role: 'hour' }];
  }
  return [{ clip: 'to_' + (60 - m), role: 'minute' }, { clip: 'h_' + next, role: 'hour' }];
}
export function words(lang, style, h12, m, clipsIndex) {
  const L = clipsIndex && (clipsIndex[lang] || clipsIndex);
  return speak(lang, style, h12, m).map((s) => {
    const c = L && L[s.clip];
    return { text: c ? c.text : s.clip, role: s.role, clip: s.clip };
  });
}
export function hourHandPosition(lang, style, h12, m) {
  return { h12, m };
}
