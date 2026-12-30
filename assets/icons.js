// All map symbols are drawn here, so the site needs no icon files.
export const SIDE = { blue: '#1f62d0', red: '#d3222f', '': '#3d4b57', other: '#3d4b57' };
const P2 = d => new Path2D(d);
const G = {
  strike: c => { c.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 4 : 9.4, a = i * Math.PI / 8 - Math.PI / 2; c.lineTo(12 + r * Math.cos(a), 12 + r * Math.sin(a)); } c.closePath(); c.fill(); },
  ground: c => { c.lineWidth = 3; c.stroke(P2('M5 5.5l6.5 6.5L5 18.5M12.5 5.5L19 12l-6.5 6.5')); },
  naval: c => { c.fill(P2('M3 14h18l-3 5.5H6zM9 13V8.5h6V13zM11 8V4h2v4z')); },
  attack: c => { c.beginPath(); c.arc(12, 12, 4, 0, 7); c.fill(); c.lineWidth = 2.4; c.stroke(P2('M12 3v4M12 17v4M3 12h4M17 12h4')); },
  diplomacy: c => { c.fill(P2('M4 5h16v11h-8.5L7 20.5V16H4z')); },
  politics: c => { c.fill(P2('M4 11h16v9H4zM8.5 3.5h7V10h-7z')); },
  other: c => { c.beginPath(); c.arc(12, 12, 4.4, 0, 7); c.fill(); },
  news: c => { c.lineWidth = 2.4; c.stroke(P2('M5 7h14M5 12h14M5 17h8')); },
  air: c => c.fill(P2('M12 2c.9 0 1.5 1 1.5 2.5v4.8l7.3 4.6v2.1l-7.3-2.2v4.4l2.3 1.8v1.6L12 20.4l-3.8 1.2V20l2.3-1.8v-4.4L3.200 16v-2.100l7.300-4.600V4.500C10.500 3 11.100 2 12 2z')),
  navy: c => { c.lineWidth = 2.2; c.beginPath(); c.arc(12, 5, 2, 0, 7); c.stroke(); c.stroke(P2('M12 7v13M8 10.500h8M4.500 13.500c.4 4 3.700 6.500 7.500 6.500s7.100-2.500 7.500-6.500')); },
  army: c => c.fill(P2('M12 2.500l7.500 2.700v5.600c0 5-3.200 8.300-7.500 10.700-4.300-2.400-7.500-5.700-7.500-10.700V5.200z')),
  nuclear: c => { for (let i = 0; i < 3; i++) { const a = i * 2 * Math.PI / 3 - Math.PI / 2; c.beginPath(); c.arc(12, 12, 9.6, a - .52, a + .52); c.arc(12, 12, 3.6, a + .52, a - .52, true); c.closePath(); c.fill(); } c.beginPath(); c.arc(12, 12, 2, 0, 7); c.fill(); },
  radar: c => { c.lineWidth = 2.2; c.stroke(P2('M5.500 18.500a9.200 9.200 0 0 1 0-13M18.500 5.500a9.200 9.200 0 0 1 0 13M8.500 15.500a5 5 0 0 1 0-7M15.500 8.500a5 5 0 0 1 0 7')); c.beginPath(); c.arc(12, 12, 2, 0, 7); c.fill(); },
  logistics: c => { c.lineWidth = 2; c.stroke(P2('M4 8l8-4 8 4v8.500l-8 4-8-4zM4 8l8 4 8-4M12 12v8.500')); },
  star: c => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 9.5, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(12 + r * Math.cos(a), 12 + r * Math.sin(a)); } c.closePath(); c.fill(); },
  choke: c => { c.lineWidth = 2.600; c.stroke(P2('M5 5l5.500 7L5 19M19 5l-5.500 7L19 19')); },
  arrow: c => c.fill(P2('M12 2l7 8.500h-4.300V22H9.300V10.500H5z')),
  cyber: c => { c.lineWidth = 2; c.stroke(P2('M4 5h16v11H4zM9 20h6M12 16v4M8.500 9l2 1.800-2 1.800M13 12.600h3')); },
  sabotage: c => { c.fill(P2('M12 2.500c1 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.600 1.500-3.800 2.300-5.700 1.200.8 1.700 1.600 1.900 2.700C12.300 8.500 12.700 5.500 12 2.500z')); },
  cable: c => { c.lineWidth = 2.200; c.stroke(P2('M3 8c3-3 5 3 8 0M13 16c3-3 5 3 8 0M10 13l4-5M14 13l-4 5')); },
  drone: c => { c.lineWidth = 2; c.stroke(P2('M7 7l10 10M17 7L7 17')); for (const [x, y] of [[6, 6], [18, 6], [6, 18], [18, 18]]) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.stroke(); } },
  jam: c => { c.lineWidth = 2; c.stroke(P2('M12 12v8M8.500 8.500a5 5 0 0 1 7 0M5.500 5.500a9.200 9.200 0 0 1 13 0M4 20L20 4')); },
  info: c => { c.fill(P2('M4 10v4h3l7 4V6L7 10z')); c.lineWidth = 2; c.stroke(P2('M17 9.500c1.300 1.500 1.300 3.500 0 5M19.500 7c2.500 3 2.500 7 0 10')); },
  theft: c => { c.lineWidth = 2; c.stroke(P2('M5 8h14v11H5zM8.500 8V6a3.500 3.500 0 0 1 7 0v2M12 12v3')); },
  flag: c => { c.fill(P2('M6 3h12l-3 4.500 3 4.500H8v9H6z')); }
};
const LETTER = { oil: 'O', gas: 'G', ree: 'R', battery: 'L', uranium: 'U', chips: 'C', metals: 'M', food: 'F' };

function make(size, draw) {
  const k = 2, cv = document.createElement('canvas'); cv.width = cv.height = size * k;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.scale(k, k); c.lineCap = c.lineJoin = 'round'; draw(c, size);
  return [c.getImageData(0, 0, size * k, size * k), { pixelRatio: k }];
}
const glyph = (c, name, size, scale, color) => { c.save(); c.translate(size / 2, size / 2); c.scale(scale, scale); c.translate(-12, -12); c.fillStyle = c.strokeStyle = color; G[name](c); c.restore(); };
const disc = (c, s, fill, ring, w = 1.6) => { c.beginPath(); c.arc(s / 2, s / 2, s / 2 - w, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = ring; c.stroke(); };
const box = (c, s, fill, ring, r = 4, w = 1.4) => { c.beginPath(); c.roundRect(w, w, s - 2 * w, s - 2 * w, r); c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = ring; c.stroke(); };

export function addIcons(map, RES_TYPES) {
  const add = (id, size, draw) => map.addImage(id, ...make(size, draw));
  for (const [s, col] of [['blue', SIDE.blue], ['red', SIDE.red], ['none', SIDE['']]]) {
    for (const g of ['strike', 'ground', 'naval', 'attack', 'diplomacy', 'politics', 'other', 'news'])
      add(`ev-${g}-${s}`, 26, (c, z) => { disc(c, z, col, '#fff'); glyph(c, g, z, .62, '#fff'); });
    for (const g of ['air', 'navy', 'army', 'nuclear', 'radar', 'logistics'])
      add(`base-${g}-${s}`, 22, (c, z) => { box(c, z, '#fff', col, 5, 1.8); glyph(c, g, z, .6, col); });
    add(`fleet-${s}`, 32, (c, z) => { box(c, z, col, '#fff', 8, 2); glyph(c, 'naval', z, .86, '#fff'); });
    add(`flag-${s}`, 26, (c, z) => { c.shadowColor = '#fff'; c.shadowBlur = 3; glyph(c, 'flag', z, 1, col); });
  }
  for (const k of ['cyber', 'sabotage', 'cable', 'drone', 'jam', 'info', 'theft']) add('hy-' + k, 24, (c, z) => { box(c, z, '#5b2a86', '#fff', 6, 1.6); glyph(c, k, z, .62, '#fff'); });
  add('front-arrow', 28, (c, z) => { c.save(); c.translate(2, 2); c.lineWidth = 3.6; c.strokeStyle = '#fff'; c.stroke(P2('M12 2l7 8.5h-4.3V22H9.3V10.5H5z')); c.fillStyle = '#e0101f'; c.fill(P2('M12 2l7 8.5h-4.3V22H9.3V10.5H5z')); c.restore(); });
  add('unit', 12, (c, z) => { c.beginPath(); c.moveTo(6, 1); c.lineTo(11, 6); c.lineTo(6, 11); c.lineTo(1, 6); c.closePath(); c.fillStyle = '#8c0d18'; c.fill(); c.lineWidth = 1; c.strokeStyle = '#fff'; c.stroke(); });
  add('hq', 17, (c, z) => { box(c, z, '#8c0d18', '#fff', 2, 1.2); glyph(c, 'star', z, .5, '#fff'); });
  add('capital', 15, (c, z) => { c.shadowColor = '#fff'; c.shadowBlur = 2; glyph(c, 'star', z, .66, '#101b25'); });
  add('city', 8, (c, z) => disc(c, z, '#101b25', '#fff', 1.1));
  add('port', 20, (c, z) => { disc(c, z, '#fff', '#1b3a52', 1.5); glyph(c, 'navy', z, .56, '#1b3a52'); });
  add('strategic', 18, (c, z) => { c.save(); c.translate(9, 9); c.rotate(Math.PI / 4); c.beginPath(); c.roundRect(-5.4, -5.4, 10.8, 10.8, 1.5); c.fillStyle = '#f2b632'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#1a2530'; c.stroke(); c.restore(); });
  for (const [k, col] of [['open', '#1c7f5c'], ['disrupted', '#d07908'], ['closed', '#c01c2b']]) add('choke-' + k, 24, (c, z) => { disc(c, z, col, '#fff', 1.8); glyph(c, 'choke', z, .52, '#fff'); });
  for (const k in RES_TYPES) add('res-' + k, 18, (c, z) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(9 + 8 * Math.cos(a), 9 + 8 * Math.sin(a)); } c.closePath(); c.fillStyle = RES_TYPES[k][1]; c.fill(); c.lineWidth = 1.3; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.font = '700 9.5px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(LETTER[k], 9, 9.6); });
  // repeating hatches for disputed, contested and occupied areas
  const hatch = (id, col, w, bg) => map.addImage(id, ...(() => { const [im] = make(8, (c, z) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, z, z); } c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'square'; for (const o of [-8, 0, 8]) { c.beginPath(); c.moveTo(o, 8); c.lineTo(o + 8, 0); c.stroke(); } }); return [im, { pixelRatio: 2 }]; })());
  hatch('h-claim', 'rgba(255,170,60,.95)', 1.5, 'rgba(255,150,40,.16)'); hatch('h-joint', 'rgba(140,240,190,.95)', 1.3, 'rgba(70,211,192,.18)'); hatch('h-want', 'rgba(224,60,30,.95)', 1.6, 'rgba(255,120,60,.22)'); hatch('h-hold', 'rgba(20,120,110,.9)', 1.4, 'rgba(70,211,192,.22)');
  hatch('h-dispute', 'rgba(122,78,10,.75)', 1.3); hatch('h-mix', 'rgba(60,40,70,.6)', 1.6); hatch('h-occ', 'rgba(255,255,255,.28)', 1, 'rgba(176,22,34,.86)'); hatch('h-gray', 'rgba(50,58,66,.75)', 1.6, 'rgba(225,225,220,.55)');
  for (const i of [0, 1]) for (const k of TEX) map.addImage(`t-${i}-${k}`, ...make(8, c => texture(c, i, k)));
}
// Textures over the blue, white and red scale: the colour names the bloc, the texture tells groups apart. x is contested ground. Ink 0 is dark, 1 is white.
const TEX = ['1', '2', '3', '4', '5', 'x'];
function texture(c, ink, k) {
  c.strokeStyle = c.fillStyle = ink ? 'rgba(255,255,255,.5)' : 'rgba(60,40,70,.62)'; c.lineWidth = ink ? 1 : 1.4; c.lineCap = 'square';
  const l = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3]); c.stroke(); };
  if (k === '1' || k === 'x') for (const o of [-8, 0, 8]) l(o, 8, o + 8, 0);
  if (k === '2' || k === 'x') for (const o of [-8, 0, 8]) l(o, 0, o + 8, 8);
  if (k === '3') for (const [x, y] of [[2, 2], [6, 6]]) { c.beginPath(); c.arc(x, y, 1.05, 0, 7); c.fill(); }
  if (k === '4') for (const y of [2, 6]) l(0, y, 8, y);
  if (k === '5') for (const x of [2, 6]) l(x, 0, x, 8);
}
const TU = {};
export const texURL = (ink, k) => TU[ink + k] ??= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 16; const c = cv.getContext('2d'); c.scale(2, 2); texture(c, ink, k); return cv.toDataURL(); })();
// Provinces hit by violence where no map of control exists: who is behind it, texture
export const AFF = { jih: ['Islamist armed groups', '1'], gang: ['Gangs and cartels', '2'], reb: ['Rebels and separatists', '5'], com: ['Fighting between communities', '3'], state: ['Armies of two states', '4'] };
// Small inline versions for lists and legends.
export function iconURL(name, side = '', size = 22) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size * 2; const c = cv.getContext('2d'); c.scale(2, 2); c.lineCap = c.lineJoin = 'round';
  disc(c, size, SIDE[side] || SIDE[''], 'rgba(255,255,255,0)', 0.01); glyph(c, name, size, size / 24 * .66, '#fff'); return cv.toDataURL();
}
