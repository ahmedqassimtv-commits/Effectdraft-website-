// The wait for an answer, told our own way: every effect starts as a draft. A square carries one of our app marks as a
// drawing first, with guides and pen points; then its colour comes in along the mark's own slant and it is the finished
// icon. Finished icons line up beside it while the wait goes on.
// Any <span data-draft> in the page is alive while it is on screen; data-draft says what is happening.
(() => {
'use strict';
/** EffectDraft's own mark, then app marks (apps.js): colour, and the drawing on a 240 square. */
const MARKS = [
  ['#74AAFF', 'M22 0H218A22 22 0 0 1 240 22V56L96 92H240V148L96 184H240V218A22 22 0 0 1 218 240H22A22 22 0 0 1 0 218V22A22 22 0 0 1 22 0Z'],
  ['#F0A34A', 'M0 0H240V240H0Z M92 0H120L60 240H32Z M180 0H208L148 240H120Z'], // FilmDraft Pro
  ['#39C9D6', 'M0 0H240V240H0Z M240 102L120 120L240 138Z M0 102L120 120L0 138Z'], // FotoDraft
  ['#D65BFF', 'M0 0H240V240H0Z M240 66L96 102H240Z M0 174L144 138H0Z'], // MotionDraft Pro
  ['#E4F25A', 'M134 134 L134 240 L240 240 L240 134Z M143.34 26.81 L160.81 96.66 L230.66 79.19 L213.19 9.34Z M106 106 L106 0 L0 0 L0 106Z M106 134 L0 134 L0 240 L106 240Z'], // QuickDraft
  ['#2FB983', 'M0 0 L0 240 L240 240 L240 0Z M175 96 L203 96 L203 144 L175 144Z M129 64 L157 64 L157 176 L129 176Z M83 44 L111 44 L111 196 L83 196Z M37 84 L65 84 L65 156 L37 156Z'], // AudioDraft
  ['#F3743F', 'M0 0 L0 240 L240 240 L240 0Z M209.95 50.56 L210 52 L209.95 53.44 L209.81 54.87 L209.58 56.29 L209.25 57.69 L208.83 59.07 L208.33 60.42 L207.73 61.73 L207.05 63 L206.29 64.22 L205.45 65.39 L204.54 66.51 L203.56 67.56 L202.51 68.54 L201.39 69.45 L200.22 70.29 L199 71.05 L197.73 71.73 L196.42 72.33 L195.07 72.83 L193.69 73.25 L192.29 73.58 L190.87 73.81 L189.44 73.95 L188 74 L186.56 73.95 L185.13 73.81 L183.71 73.58 L182.31 73.25 L150 105.56 L150 150 L105.56 150 L73.25 182.31 L73.58 183.71 L73.81 185.13 L73.95 186.56 L74 188 L73.95 189.44 L73.81 190.87 L73.58 192.29 L73.25 193.69 L72.83 195.07 L72.33 196.42 L71.73 197.73 L71.05 199 L70.29 200.22 L69.45 201.39 L68.54 202.51 L67.56 203.56 L66.51 204.54 L65.39 205.45 L64.22 206.29 L63 207.05 L61.73 207.73 L60.42 208.33 L59.07 208.83 L57.69 209.25 L56.29 209.58 L54.87 209.81 L53.44 209.95 L52 210 L50.56 209.95 L49.13 209.81 L47.71 209.58 L46.31 209.25 L44.93 208.83 L43.58 208.33 L42.27 207.73 L41 207.05 L39.78 206.29 L38.61 205.45 L37.49 204.54 L36.44 203.56 L35.46 202.51 L34.55 201.39 L33.71 200.22 L32.95 199 L32.27 197.73 L31.67 196.42 L31.17 195.07 L30.75 193.69 L30.42 192.29 L30.19 190.87 L30.05 189.44 L30 188 L30.05 186.56 L30.19 185.13 L30.42 183.71 L30.75 182.31 L31.17 180.93 L31.67 179.58 L32.27 178.27 L32.95 177 L33.71 175.78 L34.55 174.61 L35.46 173.49 L36.44 172.44 L37.49 171.46 L38.61 170.55 L39.78 169.71 L41 168.95 L42.27 168.27 L43.58 167.67 L44.93 167.17 L46.31 166.75 L47.71 166.42 L49.13 166.19 L50.56 166.05 L52 166 L53.44 166.05 L54.87 166.19 L56.29 166.42 L57.69 166.75 L90 134.44 L90 90 L134.44 90 L166.75 57.69 L166.75 57.69 L166.42 56.29 L166.19 54.87 L166.05 53.44 L166 52 L166.05 50.56 L166.19 49.13 L166.42 47.71 L166.75 46.31 L167.17 44.93 L167.67 43.58 L168.27 42.27 L168.95 41 L169.71 39.78 L170.55 38.61 L171.46 37.49 L172.44 36.44 L173.49 35.46 L174.61 34.55 L175.78 33.71 L177 32.95 L178.27 32.27 L179.58 31.67 L180.93 31.17 L182.31 30.75 L183.71 30.42 L185.13 30.19 L186.56 30.05 L188 30 L189.44 30.05 L190.87 30.19 L192.29 30.42 L193.69 30.75 L195.07 31.17 L196.42 31.67 L197.73 32.27 L199 32.95 L200.22 33.71 L201.39 34.55 L202.51 35.46 L203.56 36.44 L204.54 37.49 L205.45 38.61 L206.29 39.78 L207.05 41 L207.73 42.27 L208.33 43.58 L208.83 44.93 L209.25 46.31 L209.58 47.71 L209.81 49.13Z'], // VectorDraft
  ['#FF5A4E', 'M240 240 L240 0 L0 0 L0 56 L156 56 L184 56 L184 84 L184 240Z M0 240 L156 240 L156 84 L0 84Z'], // PDFDraft
  ['#9EEB50', 'M0 0 L0 240 L240 240 L240 0Z M200 120 L199.83 125.23 L199.32 130.44 L198.46 135.61 L197.27 140.71 L195.75 145.72 L193.91 150.61 L191.75 155.38 L189.28 160 L186.52 164.45 L183.47 168.7 L180.15 172.75 L176.57 176.57 L172.75 180.15 L168.7 183.47 L164.45 186.52 L160 189.28 L155.38 191.75 L150.61 193.91 L145.72 195.75 L140.71 197.27 L135.61 198.46 L130.44 199.32 L125.23 199.83 L120 200 L114.77 199.83 L109.56 199.32 L104.39 198.46 L99.29 197.27 L94.28 195.75 L89.39 193.91 L84.62 191.75 L80 189.28 L75.55 186.52 L71.3 183.47 L67.25 180.15 L63.43 176.57 L59.85 172.75 L56.53 168.7 L53.48 164.45 L50.72 160 L48.25 155.38 L46.73 152.03 L199.79 114.36 L199.83 114.77Z M193.27 87.97 L40.21 125.64 L40.17 125.23 L40 120 L40.17 114.77 L40.68 109.56 L41.54 104.39 L42.73 99.29 L44.25 94.28 L46.09 89.39 L48.25 84.62 L50.72 80 L53.48 75.55 L56.53 71.3 L59.85 67.25 L63.43 63.43 L67.25 59.85 L71.3 56.53 L75.55 53.48 L80 50.72 L84.62 48.25 L89.39 46.09 L94.28 44.25 L99.29 42.73 L104.39 41.54 L109.56 40.68 L114.77 40.17 L120 40 L125.23 40.17 L130.44 40.68 L135.61 41.54 L140.71 42.73 L145.72 44.25 L150.61 46.09 L155.38 48.25 L160 50.72 L164.45 53.48 L168.7 56.53 L172.75 59.85 L176.57 63.43 L180.15 67.25 L183.47 71.3 L186.52 75.55 L189.28 80 L191.75 84.62Z'], // ColorDraft
  ['#978DA7', 'M240 0 L0 0 L0 60 L240 60Z M240 240 L240 88 L134 88 L134 240Z M0 240 L106 240 L106 88 L0 88Z'], // LayoutDraft
  ['#C98B6B', 'M240 0 L0 0 L0 52.86 L120 122.14 L240 52.86Z M240 240 L240 80.57 L132 142.93 L132 240Z M0 240 L108 240 L108 142.93 L0 80.57Z'], // ModelDraft
  ['#E86DB1', 'M0 0 L0 240 L240 240 L240 0Z M65.9 206.32 L65.88 206.32 L65.78 207.39 L65.5 209.07 L65.11 210.73 L64.62 212.36 L64.02 213.95 L63.32 215.5 L62.52 217 L61.62 218.44 L60.63 219.83 L59.55 221.14 L58.38 222.38 L57.14 223.55 L55.83 224.63 L54.44 225.62 L53 226.52 L51.5 227.32 L49.95 228.02 L48.36 228.62 L46.73 229.11 L45.07 229.5 L43.39 229.78 L41.7 229.94 L40 230 L38.3 229.94 L36.61 229.78 L34.93 229.5 L33.27 229.11 L31.64 228.62 L30.05 228.02 L28.5 227.32 L27 226.52 L25.56 225.62 L24.17 224.63 L22.86 223.55 L21.62 222.38 L20.45 221.14 L19.37 219.83 L18.38 218.44 L17.48 217 L16.68 215.5 L15.98 213.95 L15.38 212.36 L14.89 210.73 L14.5 209.07 L14.22 207.39 L14.06 205.7 L14 204 L14.06 202.3 L14.12 201.68 L14.1 201.68 L14.13 201.53 L14.22 200.61 L14.5 198.93 L14.89 197.27 L14.96 197.04 L14.98 196.91 L15.95 192 L17 187.15 L18.12 182.37 L19.33 177.67 L20.61 173.03 L21.97 168.47 L23.4 163.98 L24.91 159.56 L26.5 155.22 L28.17 150.95 L29.91 146.76 L31.73 142.64 L33.63 138.6 L35.6 134.63 L37.65 130.75 L39.77 126.94 L41.96 123.21 L44.23 119.57 L46.58 116 L48.99 112.51 L51.48 109.11 L54.04 105.79 L56.66 102.55 L59.36 99.4 L62.12 96.32 L64.95 93.33 L67.85 90.43 L70.81 87.61 L73.84 84.87 L76.92 82.21 L80.07 79.64 L83.29 77.15 L86.56 74.74 L89.89 72.41 L93.28 70.16 L96.73 68 L100.24 65.91 L103.8 63.9 L107.42 61.96 L111.1 60.11 L114.84 58.33 L118.63 56.62 L122.47 54.99 L126.38 53.42 L130.34 51.93 L134.35 50.51 L138.43 49.16 L142.56 47.88 L146.74 46.67 L150.99 45.52 L155.29 44.43 L159.65 43.41 L164.07 42.46 L168.55 41.56 L173.09 40.73 L177.69 39.95 L182.35 39.24 L187.07 38.58 L191.85 37.98 L196.69 37.42 L201.6 36.92 L206.57 36.46 L211.57 36.02 L212.43 43.98 L207.5 44.6 L202.69 45.34 L197.96 46.16 L193.31 47.06 L188.74 48.03 L184.26 49.08 L179.86 50.2 L175.54 51.4 L171.3 52.66 L167.16 53.99 L163.09 55.39 L159.12 56.85 L155.23 58.38 L151.42 59.97 L147.7 61.62 L144.07 63.34 L140.53 65.11 L137.08 66.95 L133.71 68.84 L130.43 70.8 L127.24 72.8 L124.14 74.87 L121.13 76.99 L118.2 79.16 L115.36 81.39 L112.61 83.66 L109.95 85.99 L107.38 88.37 L104.89 90.79 L102.48 93.27 L100.16 95.79 L97.93 98.36 L95.77 100.98 L93.7 103.64 L91.72 106.35 L89.81 109.1 L87.98 111.9 L86.23 114.75 L84.56 117.64 L82.96 120.57 L81.44 123.56 L80 126.58 L78.63 129.66 L77.33 132.78 L76.1 135.95 L74.95 139.17 L73.87 142.43 L72.85 145.75 L71.91 149.12 L71.04 152.53 L70.23 156 L69.49 159.52 L68.83 163.1 L68.22 166.73 L67.69 170.41 L67.22 174.14 L66.83 177.94 L66.49 181.79 L66.23 185.69 L66.03 189.66 L65.9 193.68 L65.84 197.76 L65.84 201.27 L65.94 202.3 L66 204 L65.94 205.7 L65.9 206.2Z'], // DrawDraft
];
const SPEED = { sent: 1500, search: 1150, thinking: 1700, switch: 1000 }, KEEP = 6, DARK = '#101114';
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const NS = 'http://www.w3.org/2000/svg', svg = (tag, set) => { const e = document.createElementNS(NS, tag); for (const k in set) e.setAttribute(k, set[k]); return e; };
const clamp = v => Math.min(1, Math.max(0, v)), out = t => 1 - (1 - t) ** 3, both = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
/** The corners of a drawing: where a pen would have put its points. */
const points = d => { const at = []; let x = 0, y = 0, sx = 0, sy = 0; for (const [, c, n] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) { const v = (n.match(/-?(\d+\.?\d*|\.\d+)/g) || []).map(Number), size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[c.toUpperCase()], rel = c !== c.toUpperCase(), C = c.toUpperCase();
  if (C === 'Z') { x = sx; y = sy; continue; }
  for (let i = 0; i + size <= v.length; i += size) { const s = v.slice(i, i + size); if (C === 'H') x = (rel ? x : 0) + s[0]; else if (C === 'V') y = (rel ? y : 0) + s[0]; else { x = (rel ? x : 0) + s.at(-2); y = (rel ? y : 0) + s.at(-1); } if (C === 'M' && !i) { sx = x; sy = y; } at.push([x, y]); } }
  return at.filter((p, i) => at.findIndex(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 16) === i).slice(0, 14); };
const icon = ([c, d], size) => { const s = svg('svg', { viewBox: '0 0 1024 1024', width: size, height: size }); s.append(svg('rect', { width: 1024, height: 1024, rx: 228, fill: c }), svg('path', { d, transform: 'translate(256 256) scale(2.1333)', fill: DARK, 'fill-rule': 'evenodd' })); return s; };

let ids = 0;
function build(box) {
  const id = 'dft' + ids++, s = svg('svg', { viewBox: '0 0 480 480', class: 'dft' });
  s.innerHTML = `<defs><clipPath id="${id}"><polygon/></clipPath></defs><rect class="t" x="3" y="3" width="474" height="474" rx="106"/><g class="g"><path d="M120 0V480M360 0V480M0 120H480M0 360H480"/></g><g transform="translate(120 120)"><path class="o" fill="none"/></g>
<g clip-path="url(#${id})"><rect class="f" width="480" height="480" rx="107"/><path class="m" transform="translate(120 120)" fill="${DARK}" fill-rule="evenodd"/></g><g class="n" transform="translate(120 120)"></g><circle class="p" r="11"/>`;
  const row = document.createElement('span'); row.className = 'dft-row'; box.replaceChildren(s, row);
  const q = c => s.querySelector(c); box.dft = { s, row, clip: s.querySelector('polygon'), line: q('.o'), fill: q('.f'), mark: q('.m'), nodes: q('.n'), pen: q('.p'), grid: q('.g'), n: -1, born: performance.now(), done: 0 };
}
function load(k, i) {
  const [c, d] = MARKS[i % MARKS.length]; k.n = i; k.line.setAttribute('d', d); k.mark.setAttribute('d', d); k.fill.setAttribute('fill', c); k.s.style.setProperty('--c', c); k.len = k.line.getTotalLength(); k.line.style.strokeDasharray = k.len;
  k.pts = points(d); k.nodes.replaceChildren(...k.pts.map(([x, y]) => svg('rect', { x: x - 9, y: y - 9, width: 18, height: 18, rx: 3 })));
  // when the pen passes each point
  const path = Array.from({ length: 121 }, (_, j) => k.line.getPointAtLength(k.len * j / 120)); k.when = k.pts.map(([x, y]) => path.reduce((b, p, j) => { const h = Math.hypot(p.x - x, p.y - y); return h < b[0] ? [h, j / 120] : b; }, [1e9, 0])[1]);
}
/** One mark from nothing to finished: 0 to .5 drawn, .5 to .7 coloured, held, then the square empties for the next. */
function frame(k, now, ms) {
  const t0 = still ? .8 : Math.max(0, (now - k.born) / ms), i = Math.floor(t0), t = still ? .8 : t0 - i;
  if (i !== k.n) { if (k.n >= 0) { const m = icon(MARKS[k.n % MARKS.length], 26); k.row.append(m); if (k.row.children.length > KEEP) k.row.firstChild.remove(); } load(k, i); }
  const draw = both(clamp(t / .5)), colour = both(clamp((t - .5) / .2)), leave = both(clamp((t - .9) / .1));
  k.line.style.strokeDashoffset = k.len * (1 - draw);
  // the edge of the colour has the slant of the mark: 36 across for every 144 along
  const a = -140 + colour * 780, b = -140 + leave * 780; k.clip.setAttribute('points', `${b},-10 ${a},-10 ${a - 124},490 ${b - 124},490`);
  const p = k.line.getPointAtLength(k.len * draw); k.pen.setAttribute('cx', p.x + 120); k.pen.setAttribute('cy', p.y + 120); k.pen.style.opacity = t < .52 ? 1 : 0;
  const gone = 1 - clamp((t - .5) / .14); k.nodes.style.opacity = k.grid.style.opacity = gone; k.line.style.opacity = leave ? 0 : 1;
  [...k.nodes.children].forEach((n, j) => { const s = out(clamp((draw - k.when[j]) / .08)); n.style.transform = `scale(${s})`; });
  const pop = t > .68 && t < .86 ? 1 + .05 * Math.sin((t - .68) / .18 * Math.PI) : 1; k.s.style.transform = `scale(${pop})`;
}
let running = false;
function tick(now) { const list = document.querySelectorAll('[data-draft]'); if (!list.length) { running = false; return; }
  if (!document.hidden) list.forEach(b => { if (!b.dft) build(b); const k = b.dft, ms = SPEED[b.dataset.draft] || SPEED.sent; if (k.ms && k.ms !== ms) k.born = now - (now - k.born) / k.ms * ms; k.ms = ms; frame(k, now, ms); });
  if (still) { running = false; return; } requestAnimationFrame(tick); }
const wake = () => { if (!running && document.querySelector('[data-draft]')) { running = true; requestAnimationFrame(tick); } };
new MutationObserver(wake).observe(document.body, { childList: true, subtree: true });
wake();
})();
