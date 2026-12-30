// The phone layout: a sheet that is dragged by its handle, the menu behind "More" and the panel of layers.
const $ = i => document.getElementById(i), B = document.body.classList, root = document.documentElement.style;
export const isPhone = () => innerWidth < 820;
let at = 'half';
const nav = () => $('tabs').offsetHeight || 58, HEIGHT = { low: () => 104, half: () => Math.round(innerHeight * .46), full: () => innerHeight - nav() - 60 };
export function snap(k = 'half') { if (!isPhone()) return; at = k; root.setProperty('--sh', HEIGHT[k]() + 'px'); B.toggle('sheet-full', k === 'full'); B.toggle('sheet-low', k === 'low'); }
function grab(el, shut) {
  const g = document.createElement('button'); g.className = 'grab'; g.setAttribute('aria-label', 'Resize the panel'); el.prepend(g); let y0 = 0, h0 = 0, h = 0, t0 = 0, moved = false;
  g.addEventListener('pointerdown', e => { g.setPointerCapture(e.pointerId); y0 = e.clientY; h0 = h = el.offsetHeight; t0 = performance.now(); moved = false; B.add('dragging'); });
  g.addEventListener('pointermove', e => { if (!B.contains('dragging')) return; const d = y0 - e.clientY; if (Math.abs(d) > 5) moved = true; h = Math.max(40, Math.min(HEIGHT.full(), h0 + d)); if (moved) root.setProperty('--sh', h + 'px'); });
  const up = () => {
    if (!B.contains('dragging')) return; B.remove('dragging'); if (!moved) return snap(at === 'half' ? 'full' : 'half');
    const v = (h - h0) / Math.max(1, performance.now() - t0), order = ['low', 'half', 'full'], near = order.reduce((a, k) => Math.abs(HEIGHT[k]() - h) < Math.abs(HEIGHT[a]() - h) ? k : a, 'half');
    if (Math.abs(v) > .5) { const i = order.indexOf(at) + (v > 0 ? 1 : -1); if (i < 0) return shut(); return snap(order[Math.min(2, i)]); } // a quick flick goes one step further
    if (h < 70) return shut(); snap(near);
  };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
}
export function phone() {
  grab($('left'), () => { B.remove('left-open'); snap(); }); grab($('right'), () => { $('closeRight').click(); snap(); });
  const more = $('more'), key = $('key'), shut = () => { B.remove('more-open'); more.setAttribute('aria-expanded', false); };
  more.onclick = () => more.setAttribute('aria-expanded', B.toggle('more-open')); document.addEventListener('click', e => { if (!e.target.closest('#more')) shut(); }); $('moreAbout').onclick = () => $('fresh').click();
  key.onclick = () => key.setAttribute('aria-expanded', B.toggle('key-open')); $('layersX').onclick = () => $('layersBtn').click();
  const place = () => { const q = $('lquick'), bar = document.querySelector('.mapbar'), l = [$('allnone'), $('presets')]; if (isPhone()) l.forEach(x => q.append(x)); else l.forEach(x => bar.append(x)); snap(at); };
  matchMedia('(max-width:819px)').addEventListener('change', place); addEventListener('resize', () => snap(at)); place();
}
export function phoneTab(t) { queueMicrotask(() => $('more').classList.toggle('on', !!b)); const b = document.querySelector(`#tabs .mo [data-tab="${t}"]`); $('moreT').textContent = b ? b.textContent : 'More'; snap(); }
