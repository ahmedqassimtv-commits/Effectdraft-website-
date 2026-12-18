// effectdraft.com — How it fits together: draws the lines between boxes and highlights what a box connects to.
(() => {
'use strict';
const { $, $$, still } = window.ED;
const map = $('#map'), svg = $('#wires'); if (!map) return;
const boxes = $$('.box', map), pairs = [];
boxes.forEach(b => (b.dataset.to || '').split(/\s+/).filter(Boolean).forEach(t => { const o = $('#b-' + t); if (o) pairs.push([b, o]); }));
const draw = () => {
  const m = map.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${m.width} ${m.height}`);
  svg.innerHTML = pairs.map(([a, b], i) => {
    const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect();
    const down = r2.top > r1.top;
    const x1 = r1.left + r1.width / 2 - m.left, y1 = (down ? r1.bottom : r1.top) - m.top;
    const x2 = r2.left + r2.width / 2 - m.left, y2 = (down ? r2.top : r2.bottom) - m.top;
    const my = (y1 + y2) / 2;
    return `<path data-a="${a.id}" data-b="${b.id}" class="${still ? '' : 'flow'}" d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}"/>`;
  }).join('');
};
const focus = id => {
  map.classList.toggle('focus', !!id);
  const on = new Set(id ? [id] : []);
  $$('path', svg).forEach(p => { const hit = id && (p.dataset.a === id || p.dataset.b === id); p.classList.toggle('on', !!hit); if (hit) { on.add(p.dataset.a); on.add(p.dataset.b); } });
  boxes.forEach(b => b.classList.toggle('on', on.has(b.id)));
};
let cur = null;
boxes.forEach(b => {
  b.addEventListener('click', e => { if (e.target.closest('a')) return; cur = cur === b.id ? null : b.id; focus(cur); });
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cur = cur === b.id ? null : b.id; focus(cur); } });
  b.addEventListener('pointerenter', () => { if (!cur) focus(b.id); });
  b.addEventListener('pointerleave', () => { if (!cur) focus(null); });
});
const ro = new ResizeObserver(() => { draw(); focus(cur); }); ro.observe(map);
draw();
})();
