// What the chance of each crisis in 2027 is built from. Five kinds of evidence are blended, none of them decides alone.
// market   = price of a prediction market from data/markets.json. y: how many times the period of the market fits into the year (damped), f: share of the market question that concerns this crisis
// experts  = survey of the Council on Foreign Relations for 2027, translated into a number for our narrower event
// analysts = intelligence services and institutes that watch the region, translated into a number
// history  = years with such an event [in the last ten years, in the last three]
// events   = how much is reported from the region now, compared with the five months before (data/pulse.json, automatic)
// All translations into numbers are editorial. note says what the source really says.
import { into } from './crises.js';
export const SRC_KIND = { market: ['Prediction markets', .25], experts: ['Survey of experts', .25], analysts: ['Intelligence and institutes', .25], history: ['History', .25] };
const CFRS = ['CFR, Conflicts to Watch in 2027', 'https://www.cfr.org/report/conflicts-to-watch-in-2027/'];
export const EST = {
  hormuz: { market: { id: 'ir-strike', note: 'US crude oil reaches its highest price ever by the end of 2027. The large strikes have begun, so the question is now whether exports from the Gulf fail for a long time. A record price would show that' },
    experts: { p: .6, note: 'Likelihood high: probable to highly likely for new fighting, which has come true. Lowered, because a stop of exports for weeks is a narrower event', src: CFRS },
    analysts: { p: .6, note: 'ACLED expects more fighting over sea passages, Hormuz among them. Lowered for the same reason', src: ['Newsweek on ACLED', 'https://newsweek.com/five-ways-world-going-to-get-worse-2027-12820085'] },
    history: { n: [1, 1], note: 'Exports from the Gulf failed for months in 2026, for the first time' } },
  yemen: { market: { id: 'ye-aden', y: 2.6, note: 'Houthis enter Aden by the end of March, extended to the whole year' },
    experts: { p: .75, note: 'Likelihood high for attacks on shipping and a Saudi intervention', src: CFRS },
    analysts: { p: .7, note: 'ACLED expects further surges across the Red Sea', src: ['Newsweek on ACLED', 'https://newsweek.com/five-ways-world-going-to-get-worse-2027-12820085'] },
    history: { n: [7, 1], note: 'Large offensives in 2017 to 2022 and again in 2026' } },
  cuba: { market: { id: 'cu-strike', y: 1.8, note: 'Another US strike by the end of January, extended to the whole year' },
    experts: { p: .5, note: 'Likelihood moderate: an even chance that US pressure brings down the government', src: CFRS },
    analysts: { p: .5, note: 'Reports of growing US threats and a stop of fuel deliveries, no number given', src: ['Newsweek on ACLED', 'https://newsweek.com/five-ways-world-going-to-get-worse-2027-12820085'] },
    history: { n: [1, 1], note: 'The only US strikes since 1961 came in 2026' } },
  baltic: { market: { id: 'ru-eu', note: 'A Russian strike hits an EU country by the end of 2027' },
    experts: { p: .15, note: 'Likelihood low: improbable to highly unlikely', src: CFRS },
    analysts: { p: .15, note: 'Danish intelligence: the risk of a limited attack on a neighbour is low but growing. Highest in the Baltic Sea', src: ['United24 on the DDIS report', 'https://united24media.com/world/danish-intelligence-warns-the-baltic-sea-faces-the-highest-risk-of-a-russian-clash-with-nato-25304'] },
    history: { n: [0, 0], note: 'Missiles and drones came down in Poland, Romania and Finland in 2026, but none was shown to be a deliberate strike' } },
  kashmir: { market: { id: 'in-pk', y: 2.5, note: 'Indian strike by the end of March, extended to the whole year' },
    experts: { p: .45, note: 'Likelihood moderate: about an even chance of armed conflict', src: CFRS },
    analysts: { p: .35, note: 'ACLED projects escalating conflict across South Asia', src: ['Arab News on ACLED', 'https://www.arabnews.pk/pakistan/pakistan-among-worlds-six-most-conflict-affected-countries-as-monitor-warns-of-worse-2027-3010962'] },
    history: { n: [2, 1], note: 'Air strikes in 2019 and 2025. India counted 11 violations of the ceasefire line in 2026 after 39 the year before' } },
  taiwan: { market: { id: 'cn-block', note: 'China blockades Taiwan by the end of 2027' },
    experts: { p: .2, note: 'Likelihood moderate, but for any severe crisis. A blockade is rarer than that', src: CFRS },
    analysts: { p: .1, note: 'US intelligence saw no plan to invade in 2027 and no fixed date in March 2026. The Pentagon wrote in December that China is refining a blockade as one of three options', src: ['Al Jazeera on the US threat assessment', 'https://www.aljazeera.com/news/2026/3/19/us-intelligence-agencies-not-expecting-china-to-invade-taiwan-in-2027'] },
    history: { n: [0, 0], note: 'Large exercises almost every year and checks of ships by radio in December 2026, never a real blockade' } },
  georgia: { market: { id: 'ru-inv', f: .3, note: 'Russia invades another country, about a third of it counted for Georgia' },
    analysts: { p: .2, note: 'Georgia’s security service says that Moscow prepares an annexation of both regions. Independent analysts read the treaty and the new officials of 2026 in the same way', src: ['bne IntelliNews, 26 Nov 2026', 'https://www.intellinews.com/georgian-intelligence-says-russia-is-preparing-to-annex-abkhazia-and-south-ossetia-488880/'] },
    history: { n: [0, 0], note: 'The last war was in 2008' } },
  korea: { experts: { p: .15, note: 'Likelihood low: improbable to highly unlikely', src: CFRS },
    analysts: { p: .08, note: 'Institutes in Seoul expect an arms race and tension at the border, but coexistence', src: ['Asia Business Daily', 'https://view.asiae.co.kr/en/article/2026122218454042020'] },
    history: { n: [0, 0], note: 'The last deadly attack at the border was in 2010. Mines wounded three soldiers in September 2026' } }
};
const logit = p => Math.log(p / (1 - p)), inv = x => 1 / (1 + Math.exp(-x)), clip = p => Math.max(.02, Math.min(.96, p));
// on = kinds of evidence that the reader wants to count. Returns the parts and the blend
export function estimate(id, markets, pulse, on = {}, hyb = null) {
  const e = EST[id], parts = [], add = (k, p, note, src, live) => parts.push({ k, name: SRC_KIND[k][0], p: clip(p), note, src, live, on: on[k] !== false });
  const m = e.market && markets[e.market.id]; if (m && !m.closed) add('market', (1 - (1 - m.p) ** (e.market.y || 1)) * (e.market.f || 1), e.market.note, ['Polymarket', m.u], true);
  if (e.experts) add('experts', e.experts.p, e.experts.note, e.experts.src); if (e.analysts) add('analysts', e.analysts.p, e.analysts.note, e.analysts.src);
  if (e.history) { const [a, b] = e.history.n; add('history', ((a + .5) / 11 + (b + .5) / 4) / 2, e.history.note); }
  const use = parts.some(x => x.on) ? parts.filter(x => x.on) : parts, w = use.reduce((s, x) => s + SRC_KIND[x.k][1], 0), c = pulse?.c?.[id], shift = c && on.events !== false ? Math.max(-.35, Math.min(.35, Math.log((c[0] + 2) / (c.slice(1).reduce((s, x) => s + x, 0) / (c.length - 1) + 2)) * .25)) : 0, hs = hyb && on.hybrid !== false ? .07 * (hyb.lv || 0) : 0;
  const base = use.reduce((s, x) => s + logit(x.p) * SRC_KIND[x.k][1], 0) / w;
  return { parts, base: clip(inv(base)), p: clip(inv(base + shift + hs)), shift, hs, now: c?.[0], before: c ? c.slice(1).reduce((s, x) => s + x, 0) / (c.length - 1) : null };
}
into(EST, 'est');
