/* sky.js - day-and-night sky that sits behind the clock.
 * createSky(containerEl) -> { setTime(totalMinutes), setEnabled(bool), el }
 */
const KEY = [ // hour, top colour, bottom colour
  [0, '#0B1740', '#25397A'], [5, '#1C2B66', '#6B5A9A'], [6.5, '#F59A7A', '#FFD79A'], [9, '#59B4F5', '#BFE6FF'],
  [13, '#4AA8F2', '#CDEBFF'], [17, '#6FB1EA', '#FFD9A0'], [19, '#F2755B', '#7A4E9C'], [20.5, '#2A2F78', '#4A3A8A'], [24, '#0B1740', '#25397A'],
];
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
export function createSky(container) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'sky'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); svg.setAttribute('aria-hidden', 'true');
  const id = 'sg' + Math.floor(Math.random() * 1e6);
  let stars = ''; for (let i = 0; i < 28; i++) { const x = (i * 37 + 11) % 97 + 1, y = (i * 53 + 7) % 70 + 2; stars += `<circle cx="${x}" cy="${y}" r="${0.4 + (i % 3) * 0.3}"/>`; }
  svg.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop class="s0" offset="0"/><stop class="s1" offset="1"/></linearGradient></defs>` +
    `<rect width="100" height="100" fill="url(#${id})"/><g class="stars" fill="#fff">${stars}</g>` +
    `<g class="cloud"><ellipse cx="18" cy="22" rx="9" ry="3.4"/><ellipse cx="24" cy="20" rx="6" ry="3.6"/><ellipse cx="78" cy="14" rx="8" ry="3"/><ellipse cx="83" cy="12.5" rx="5" ry="3"/></g>` +
    `<g class="sun"><circle r="8" fill="#FFD23F"/><circle r="11" fill="#FFD23F" opacity=".3"/></g>` +
    `<g class="moon"><circle r="7" fill="#FFF6D6"/><circle cx="3" cy="-2" r="6" fill="#1a2760" class="moonshade"/></g>`;
  container.appendChild(svg);
  const s0 = svg.querySelector('.s0'), s1 = svg.querySelector('.s1'), sun = svg.querySelector('.sun'), moon = svg.querySelector('.moon');
  const stars_ = svg.querySelector('.stars'), cloud = svg.querySelector('.cloud'), shade = svg.querySelector('.moonshade');
  let enabled = true, total = 0;
  function render() {
    const h = total / 60;
    let i = 0; while (i < KEY.length - 2 && h >= KEY[i + 1][0]) i++;
    const a = KEY[i], b = KEY[i + 1], k = (h - a[0]) / (b[0] - a[0]);
    const top = enabled ? mix(a[1], b[1], k) : '#BFE6FF', bot = enabled ? mix(a[2], b[2], k) : '#E8F6FF';
    s0.setAttribute('stop-color', top); s1.setAttribute('stop-color', bot); shade.setAttribute('fill', top);
    const day = h >= 6 && h < 18.5, night = h < 5.5 || h >= 20;
    if (!enabled) { sun.style.display = moon.style.display = stars_.style.display = 'none'; cloud.setAttribute('fill', '#fff'); cloud.style.opacity = .8; return; }
    sun.style.display = day ? '' : 'none'; moon.style.display = (h >= 18.5 || h < 6) ? '' : 'none';
    const sd = (h - 6) / 12.5, md = (((h + 5.5) % 24) / 12.5);
    sun.setAttribute('transform', `translate(${10 + sd * 80} ${72 - Math.sin(Math.PI * sd) * 55})`);
    moon.setAttribute('transform', `translate(${10 + md * 80} ${72 - Math.sin(Math.PI * Math.min(1, md)) * 55})`);
    stars_.style.display = ''; stars_.style.opacity = night ? 1 : (h >= 18.5 || h < 6) ? 0.5 : 0;
    cloud.setAttribute('fill', night ? '#8e9ad0' : '#fff'); cloud.style.opacity = night ? 0.25 : 0.85;
  }
  render();
  return { el: svg, setTime(t) { total = t; render(); }, setEnabled(b) { enabled = !!b; render(); } };
}
export default createSky;
