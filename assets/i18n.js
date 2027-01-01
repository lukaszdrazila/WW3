// Languages. The site is written in English. When another language is chosen, every text is translated at the moment it appears,
// from data/i18n/<language>.json (English text -> translation), so the rest of the code does not have to know about languages.
// Keys: a whole text as it stands in the content, a short text with # for every number, or a pattern with {} for changing parts
// ("{}, since {}" -> "{1}, od {2}"). What is missing stays in English. The files are filled by scripts/i18n.mjs and scripts/translate.py.
export const LANGS = { en: 'English', cs: 'Čeština', de: 'Deutsch', es: 'Español', fr: 'Français', pt: 'Português', ru: 'Русский', zh: '中文', ja: '日本語', ar: 'العربية', hi: 'हिन्दी' };
const get = k => { try { return JSON.parse(localStorage.getItem('ww3-' + k)); } catch { return null; } };
const asked = new URLSearchParams(location.search).get('lang');
export const lang = LANGS[asked] ? asked : LANGS[get('lang')] ? get('lang') : 'en';
if (LANGS[asked]) try { localStorage.setItem('ww3-lang', JSON.stringify(asked)); } catch { /* no storage */ }
let AND = ''; const D = new Map(), P = [], cache = new Map(), names = new Map(), months = new Map(), NUM = /[−+]?\d+(?:[.,:/]\d+)*/g;
export const miss = new Map(); // texts without a translation, for scripts/i18n_check.py
const sent = s => s.split(/(?<=[.?!…]["”’)]?) (?=[\p{Lu}\d“"‘(])/u);
// the same in the chosen language: '28. Februar' is no end of a sentence, Arabic and Hindi have no capitals, Chinese and Japanese no spaces
const ends = { ar: /(?<=[.؟!]["”)]?) /u, hi: /(?<=[।?!]["”)]?) /u, zh: /(?<=[。？！]["”）]?)(?!["”）])/u, ja: /(?<=[。？！]["”）」]?)(?!["”）」])/u }[lang] || /(?<=[.?!…]["”’»“)]?)(?<!(?<!\d)\d{1,2}\.) (?=[\p{Lu}\d¿¡“"‘«„(])/u, sent2 = s => s.split(ends).filter(Boolean);
const GLUE = lang === 'zh' || lang === 'ja' ? '' : ' ';
const low = s => s.charAt(0).toLowerCase() + s.slice(1), up = s => s.charAt(0).toUpperCase() + s.slice(1);
// {} stands for any text, # for a number. t: the kind of each group in the order in which they appear
const N1 = '([−+<]?\\d+(?:[.,:/]\\d+)*)', rx = k => ({ r: new RegExp('^' + k.split(/(\{\}|#)/).map(x => x === '{}' ? '(.+?)' : x === '#' ? N1 : x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('') + '$', 's'), t: k.match(/\{\}|#/g) });

if (lang !== 'en') {
  const [dict, countries] = await Promise.all([fetch(`data/i18n/${lang}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({})), fetch('data/countries.json').then(r => r.json()).catch(() => ({}))]);
  const dn = new Intl.DisplayNames([lang], { type: 'region' });
  for (const c of Object.values(countries)) if (c.f && /^[A-Z]{2}$/.test(c.f)) { try { const t = dn.of(c.f); if (t && t !== c.f) names.set(c.n, t); } catch { /* unknown code */ } }
  for (const [k, v] of Object.entries(dict)) { // ' in {}': the part is the name of a place and may stay as it is
    if (!v) continue; if (k.includes('{}')) { P.push([rx(k), v, k.replace(/\{\}/g, '').trim().length, /coalition$/.test(k) ? 2 : /( in| near) \{\}$|^The (enemy|Ukrainian)\b/.test(k) ? 1 : 0, /\. \{\}$/.test(k), /^\{\} \p{Lu}/u.test(k)]); if (k === '{} and {}') AND = v; continue; }
    D.set(k, v); const a = sent(k); if (a.length > 1) { const b = sent2(v), all = a.length === b.length; a.forEach((x, i) => { if ((all || !i) && b[i] && !D.has(x) && !(x in dict)) D.set(x, b[i]); }); } // lists show the first sentence alone
  }
  P.sort((a, b) => b[2] - a[2]); // the most specific pattern first
  const M = 'January February March April May June July August September October November December'.split(' '); M.forEach((m, i) => { months.set(m, [i, 'long']); months.set(m.slice(0, 3), [i, m === 'May' ? 'long' : 'short']); });
}
const fmt = o => { const f = new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' }); return { format: d => f.format(d).replace(/\s?г\.$/, ''), formatToParts: d => f.formatToParts(d) }; }, // Russian adds 'г.' to a year
  utc = (m, y, d = 15) => Date.UTC(y, months.get(m)[0], d);
const date = (m, y, gen) => { // gen: the form after a preposition, in Czech and Russian it differs (prosinec, do prosince)
  const t = fmt({ month: months.get(m)[1], year: 'numeric' }).format(utc(m, y)); if (!gen || !/^(cs|ru)$/.test(lang)) return t;
  return fmt({ day: 'numeric', month: 'long' }).formatToParts(utc(m, y)).find(x => x.type === 'month').value + ' ' + y;
};
// numbers as the language writes them: 12,500 -> 12 500, 3.5 -> 3,5; dates and times stay
const [DOT, SEP] = lang === 'en' ? ['.', ','] : (() => { const f = new Intl.NumberFormat(lang + (lang === 'pt' ? '-BR' : ''), { numberingSystem: 'latn', useGrouping: 'always' }).formatToParts(12345.6), g = t => f.find(x => x.type === t)?.value; return [g('decimal') || '.', g('group') || ',']; })();
const num = x => x.replace(/(?<![\d.,/:])\d{1,3}(?:,\d{3})+(?![\d/:])|(?<![\d.,/:])\d+\.\d+(?![\d./:])/g, y => y.replace(/[.,]/g, c => c === ',' ? SEP : DOT));
const TAIL = /^(.+?)((?: [<−+±]?\d[\d.,/]*(?: %)?)(?: → [<−+±]?\d[\d.,]*(?: %)?)?)$/;
// a list whose items can contain commas themselves: takes the longest known pieces
function list(s, deep) {
  const p = s.split(', '); if (p.length < 2 || p.length > 60) return null; const out = [];
  for (let i = 0; i < p.length;) { let hit = null; for (let j = Math.min(p.length, i + 4); j > i && !hit; j--) { const x = p.slice(i, j).join(', '); if (x === s) continue; const y = j - i > 1 ? known(x) : any(x, deep + 1); if (y?.[1]) hit = [y[0], j]; } if (!hit) return null; out.push(hit[0]); i = hit[1]; }
  return out.join(lang === 'zh' || lang === 'ja' ? '、' : lang === 'ar' ? '، ' : ', ');
}
function known(s) { const d = D.get(s) ?? names.get(s); if (d !== undefined) return [d, true]; const m = s.match(TAIL), e = m && (D.get(m[1]) ?? names.get(m[1])); return e ? [e + num(m[2]), true] : null; }
// returns [text, everything translated]
function core(s, deep = 0, gen = false) {
  if (!/\p{L}{2}/u.test(s) || /^[A-Z][A-Z0-9&.+-]{1,8}$/.test(s) && !D.has(s)) return [num(s), true];
  let m = s.match(/^([A-Z][a-z]+) (\d{4})$/); if (m && months.has(m[1])) return [date(m[1], +m[2], gen), true];
  m = s.match(/^(\d{1,2}) ([A-Z][a-z]+)(?: (\d{4}))?$/); if (m && months.has(m[2])) return [fmt({ day: 'numeric', month: months.get(m[2])[1], ...(m[3] && { year: 'numeric' }) }).format(utc(m[2], +(m[3] || 2027), +m[1])), true];
  const d = known(s); if (d) return d;
  if (/^[A-Z][a-z]{2}$/.test(s) && months.has(s)) return [/^(cs|ru)$/.test(lang) ? gen ? date(s, 2027, true).split(' ')[0] : fmt({ month: 'long' }).format(utc(s, 2027)) : fmt({ month: 'short' }).format(utc(s, 2027)), true]; // since Jul
  const n = s.match(NUM); if (n) { const h = D.get(s.replace(NUM, '#')); if (h !== undefined) { let i = 0; return [h.replace(/#(\d)?/g, (x, j) => num(n[j ? j - 1 : i++] ?? '')), true]; } }
  m = s.match(/^([^:]+): ([^.]+)$/); if (m && names.has(m[1])) return [names.get(m[1]) + ': ' + any(m[2], deep + 1)[0], true]; // France: Marine Le Pen
  let half = null;
  if (deep < 5) for (const [{ r, t: kinds }, v, len, place, open, first] of P) {
    m = s.match(r); if (!m || m.slice(1).some((x, i) => kinds[i] !== '#' && !(open && i === kinds.length - 1) && !(first && !i) && (/[.!?] \p{Lu}/u.test(x) && sent(x).length > 1 || /[^.]\.$/.test(x) && !/\.$/.test(s.slice(0, -1)) && !/\b\p{L}{1,3}\.$/u.test(x)))) continue; /* a changing part never runs over the end of a sentence */ let ok = true, j = 0; const all = m.slice(1), numbers = all.filter((x, i) => kinds[i] === '#'), forms = [...v.matchAll(/\{(\d)(g?)\}/g)]; const a = all.filter((x, i) => kinds[i] !== '#').map((x, i) => { const f = forms.find(f => +f[1] === i + 1); if (!f) return ''; const y = any(x, deep + 1, f[2]); ok &&= y[1] || place === 2 || place && !/\d|\. |, a claim/.test(x); return !y[1] && place && AND ? x.split(', ').map(z => z.split(/^and | and /).filter(Boolean).map(w => any(w, deep + 2)[0]).reduce((p, q) => AND.replace('{1}', p).replace('{2}', q))).join(', ') : y[0]; });
    const t = v.replace(/#(\d)?/g, (x, i) => num(numbers[i ? i - 1 : j++] ?? '')).replace(/\{(\d)g?\}/g, (x, i) => a[i - 1] ?? ''); if (ok) return [t, true]; if (len >= 12 && !half) half = [t, false];
  }
  if (AND && deep < 4) for (let i = s.indexOf(' and '); i > 0; i = s.indexOf(' and ', i + 1)) { const x = known(s.slice(0, i)), y = known(s.slice(i + 5)); if (x && y) return [AND.replace('{1}', x[0]).replace('{2}', y[0]), true]; }
  m = s.match(/^(20\d\d) (.+)$/); if (m && known(m[2])) return [known(m[2])[0] + ' ' + m[1], true]; // 2026 Lebanon war
  const l = list(s, deep); if (l) return [l, true];
  for (const [cut, glue] of [[s.includes(' · ') && s.split(' · '), ' · '], [s.includes(' / ') && s.split(' / '), ' / '], [sent(s), GLUE || '\u200b'], [/[:] /.test(s) && s.split(/(?<=:) /), ' '], [s.includes(' + ') && s.split(' + '), ' + ']]) {
    if (!cut || cut.length < 2 || deep > 5) continue; const a = cut.map(x => any(x, deep + 1)); if (glue === ' · ' && a.some(x => x[1])) return [a.map(x => x[0]).join(glue), true]; /* what is left is the name of a newspaper */ if (a.every(x => x[1])) return [a.map(x => x[0]).join(glue), true];
    if (!half && /^[ \u200b]$/.test(glue) && a.reduce((q, x, i) => q + (x[1] ? cut[i].length : 0), 0) > s.length * .5) half = [a.map(x => x[0]).join(glue), false];
  }
  return half || [s, false];
}
// German nouns keep their capital letter in the middle of a sentence: a noun is a word that the other texts write so after a small letter
let words = null; const noun = x => {
  if (!words) { words = new Map(); for (const v of D.values()) for (const m of v.matchAll(/(?<=[a-zäöüß,] )\p{L}+/gu)) words.set(m[0], (words.get(m[0]) || 0) + 1); }
  const w = x.match(/^\p{L}+/u)?.[0]; return w && (words.get(w) || 0) >= (words.get(low(w)) || 0) && (words.has(w) || !/\s/.test(x)) ? x : low(x);
};
const STOP = { zh: { '.': '。', ',': '，', ':': '：' }, ja: { '.': '。', ',': '、', ':': '：' }, hi: { '.': '।' }, ar: { ',': '،' } }[lang], stop = t => STOP ? t.replace(/^[.,:](?![.\d])/, c => STOP[c] || c) : t;
function any(s, deep, gen) {
  let r = core(s, deep, gen); if (r[1]) return r;
  const e = s.match(/^(.+[^.])([.:,])$/s); if (e) { const q = core(e[1], deep + 1, gen); if (q[1]) return [q[0] + (/[.。।!?…]$/.test(q[0]) ? '' : stop(e[2])), true]; }
  let m = s.match(/^([\s▶■❚×↗→←·•(“"‘<\u{1F1E6}-\u{1F1FF}]*)(.*?)([\s▶·:;,.)”"’…?!]*)$/su); if (m && (m[1] || m[3]) && m[2]) { const q = core(m[2], deep + 1, gen); if (q[1]) return [m[1] + q[0] + (/[.。।!?…]$/.test(q[0]) ? m[3].replace(/^\./, '') : stop(m[3])), true]; }
  m = s.match(/^([\s▶■❚×↗→←\u{1F1E6}-\u{1F1FF}]*)(.*?)([\s▶·]*)$/su); if (m && (m[1] || m[3]) && m[2]) { const q = core(m[2], deep + 1, gen); if (q[1]) return [m[1] + q[0] + (/[.。।!?…]$/.test(q[0]) ? m[3].replace(/^\./, '') : stop(m[3])), true]; }
  m = s.match(TAIL); if (m && deep < 6) { const q = any(m[1], deep + 1, gen); if (q[1]) return [q[0] + num(m[2]), true]; }
  for (const [a, b] of [[up, lang === 'de' ? noun : low], [low, x => lang === 'de' ? x : up(x)]]) { const x = a(s); if (x !== s && D.has(x)) return [b(D.get(x)), true]; }
  return r;
}
// Czech counts in three forms: 1 měsíc, 3 měsíce, 5 měsíců. After do, od, během and posledních the last one stays.
const FORMS = lang === 'cs' ? { měsíců: ['měsíc', 'měsíce'], let: ['rok', 'roky'], států: ['stát', 'státy'], konfliktů: ['konflikt', 'konflikty'], krizí: ['krize', 'krize'], budoucností: ['budoucnost', 'budoucnosti'], bodů: ['bod', 'body'] } : null;
const count = t => !FORMS ? t : t.replace(/(\d,\d+) let(?!\p{L})/gu, '$1 roku').replace(/(^|\S+ )([−+]?[1-4]) (měsíců|let|států|konfliktů|krizí|budoucností|bodů)(?!\p{L})/gu, (x, a, n, w) => /^(do|od|během|posledních|z|ze|Z) $/i.test(a) ? x : `${a}${n} ${FORMS[w][/1$/.test(n) ? 0 : 1]}`);
export function tr(s, quiet) {
  if (lang === 'en' || !s) return s; if (cache.has(s)) return cache.get(s);
  const t = s.replace(/\s+/g, ' ').trim(); if (!t) return s; const [x, ok] = any(t, 0); if (!ok && !quiet) miss.set(t, (miss.get(t) || 0) + 1);
  const o = (/^\s/.test(s) ? ' ' : '') + count(x) + (/\s$/.test(s) ? ' ' : ''); if (cache.size > 20000) cache.clear(); cache.set(s, o); return o;
}
// ---- texts in the page
const done = new WeakMap(), ATT = ['aria-label', 'title', 'placeholder'], SKIP = 'script,style,textarea,.maplibregl-ctrl-attrib,[data-en]';
function text(n) { const s = n.nodeValue; if (!s || done.get(n) === s || !/\p{L}|\d[.,]\d/u.test(s) || n.parentElement?.closest(SKIP)) return; const t = tr(s); done.set(n, t); if (t !== s) n.nodeValue = t; }
function attrs(e) { for (const a of ATT) { const s = e.getAttribute(a); if (!s) continue; const m = done.get(e) || {}; if (m[a] === s) continue; const t = e.closest('[data-en]') ? s : tr(s); m[a] = t; done.set(e, m); if (t !== s) e.setAttribute(a, t); } }
function walk(e) {
  if (e.nodeType === 3) return text(e); if (e.nodeType !== 1 || e.matches('script,style')) return; attrs(e);
  const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; const l = []; while (n = w.nextNode()) l.push(n); for (const x of l) x.nodeType === 3 ? text(x) : attrs(x);
}
// ---- texts on the map: every label property x gets a twin x~ in the chosen language
const LAB = ['n', 's', 't', 'd', 'name', 'label'], onMap = lang !== 'en' && lang !== 'hi'; // the map cannot join Devanagari letters
export const locField = f => !onMap ? f : Array.isArray(f) ? f[0] === 'get' && LAB.includes(f[1]) ? ['coalesce', ['get', f[1] + '~'], f] : f.map(locField) : f;
export const locData = d => { if (!onMap || !d?.features) return d; for (const f of d.features) { const p = f.properties; if (p) for (const k of LAB) if (typeof p[k] === 'string' && p[k + '~'] === undefined) { const t = tr(p[k], true); if (t !== p[k]) p[k + '~'] = t; } } return d; };
export const rtl = lang === 'ar';
export function start() {
  document.documentElement.lang = lang; document.documentElement.classList.toggle('rtl', rtl); if (lang === 'en') return;
  document.title = tr(document.title); walk(document.body);
  new MutationObserver(l => { for (const m of l) if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') attrs(m.target); else for (const n of m.addedNodes) walk(n); }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATT });
}
