/* tik.js - Tik the owl mascot, drawn in SVG.
 * tikSvg({mood:'happy'|'wow'|'think', size}) -> SVG string.  Class "blink" on the eyes animates via CSS.
 */
export function tikSvg({ mood = 'happy', cls = '' } = {}) {
  const beak = mood === 'wow' ? '<ellipse cx="100" cy="112" rx="11" ry="13" fill="#FFB020" stroke="#C97D00" stroke-width="3"/>' : '<path d="M88 106 Q100 100 112 106 L100 124 Z" fill="#FFB020" stroke="#C97D00" stroke-width="3" stroke-linejoin="round"/>';
  const brows = mood === 'think' ? '<path d="M58 62 Q70 52 84 60" stroke="#6B3E1B" stroke-width="5" fill="none" stroke-linecap="round"/>' : '';
  return `<svg class="tik ${cls}" viewBox="0 0 200 220" role="img" aria-label="Tik the owl">
  <path d="M46 52 L38 20 L72 40 Z" fill="#9B5B2A" stroke="#6B3E1B" stroke-width="5" stroke-linejoin="round"/>
  <path d="M154 52 L162 20 L128 40 Z" fill="#9B5B2A" stroke="#6B3E1B" stroke-width="5" stroke-linejoin="round"/>
  <ellipse cx="100" cy="130" rx="76" ry="78" fill="#B9733A" stroke="#6B3E1B" stroke-width="6"/>
  <ellipse cx="100" cy="150" rx="50" ry="56" fill="#FFE8C2"/>
  <g stroke="#E2C48F" stroke-width="3" fill="none" stroke-linecap="round"><path d="M80 140 q8 6 16 0 M104 140 q8 6 16 0 M88 162 q8 6 16 0 M96 182 q8 6 16 0"/></g>
  <path class="wing wing-l" d="M30 120 Q12 150 36 188 Q54 168 52 128 Z" fill="#9B5B2A" stroke="#6B3E1B" stroke-width="5" stroke-linejoin="round"/>
  <path class="wing wing-r" d="M170 120 Q188 150 164 188 Q146 168 148 128 Z" fill="#9B5B2A" stroke="#6B3E1B" stroke-width="5" stroke-linejoin="round"/>
  <circle cx="70" cy="84" r="30" fill="#fff" stroke="#6B3E1B" stroke-width="5"/><circle cx="130" cy="84" r="30" fill="#fff" stroke="#6B3E1B" stroke-width="5"/>
  <g class="eyes"><circle cx="72" cy="86" r="${mood === 'wow' ? 16 : 13}" fill="#2B1A0E"/><circle cx="128" cy="86" r="${mood === 'wow' ? 16 : 13}" fill="#2B1A0E"/><circle cx="77" cy="80" r="5" fill="#fff"/><circle cx="133" cy="80" r="5" fill="#fff"/></g>
  ${brows}${beak}
  <path d="M70 206 h20 M110 206 h20" stroke="#FFB020" stroke-width="9" stroke-linecap="round"/>
  <circle cx="100" cy="176" r="14" fill="#fff" stroke="#2F6BFF" stroke-width="4"/><path d="M100 176 V167 M100 176 L106 179" stroke="#FF5A5F" stroke-width="3" stroke-linecap="round"/>
</svg>`;
}
