// The baseline: where things are heading from today. Refreshed daily together with conflicts.js.
// {id} in a text is replaced by the current price of that market from data/markets.json.
import { CRISES, into } from './crises.js';
export const NOWCRISES = ['hormuz', 'yemen', 'cuba']; // already under way in their first phase
export const OUTLOOK = [
  'The most likely start of 2027 is more of the same. Traders give a ceasefire in Ukraine {ua-truce} by the end of the year. The danger is highest in the Gulf. US aircraft already hit the Iranian coast, and Washington weighs a large campaign. The chance that Israel and Iran strike each other again by the end of January is {ir-strike}. For another US strike on Cuba it is {cu-strike}.',
  'The Red Sea moves fastest. Taiz may fall by March ({ye-taiz}), and the question is whether Aden follows ({ye-aden}). A new war between large powers stays unlikely in any single month, but every war that ties the United States down makes it more likely.'
];
// what = the event meant by a flare-up. grow = chance per quarter that it reaches the next phase, an editorial estimate. see = markets next to it. The chance itself (p) is set by content/estimates.js.
export const CHANCE = {
  hormuz: { p: 0, grow: 0.2, see: ['ir-strike', 'ir-inv', 'ir-hormuz'], what: 'a large US or Israeli air campaign resumes or the fighting at sea spreads' },
  yemen: { p: 0, grow: 0.3, see: ['ye-taiz', 'ye-aden'], what: 'the fall of Taiz opens the way to Aden' },
  cuba: { p: 0, grow: 0.15, see: ['cu-strike', 'cu-regime'], what: 'a second US strike or a full blockade' },
  baltic: { p: 0, grow: 0.08, see: ['ru-inv', 'na-art4'], what: 'a Russian strike that hits the territory of an EU state' },
  kashmir: { p: 0, grow: 0.2, see: ['in-pk'], what: 'new strikes between India and Pakistan' },
  taiwan: { p: 0, grow: 0.3, see: ['cn-inv'], what: 'China blocks traffic to the island for at least a day' },
  georgia: { p: 0, grow: 0.3, see: ['ru-inv'], what: 'Russia annexes South Ossetia or uses force again' },
  korea: { p: 0, grow: 0.2, see: [], what: 'a deadly clash on the border of the two Koreas' }
};
export const CFR = ['CFR, Conflicts to Watch in 2027', 'https://www.cfr.org/reports/conflicts-to-watch-in-2027'];
export const COMBOS = [
  { n: 'Two straits', ids: ['hormuz', 'yemen'], x: 'Hormuz and Bab al-Mandab close together.' },
  { n: 'Two fronts for Washington', ids: ['taiwan', 'baltic'], x: 'Asia and Europe need the same ships and missiles.' },
  { n: 'Russia moves on', ids: ['georgia', 'baltic'], x: 'First the weakest neighbour, then the alliance.' },
  { n: 'Asia in crisis', ids: ['taiwan', 'korea', 'kashmir'], x: 'Three nuclear flashpoints influence each other.' },
  { n: 'Spheres of influence', ids: ['cuba', 'georgia', 'taiwan'], x: 'Each great power claims its own backyard.' },
  { n: 'Middle East as one war', ids: ['hormuz', 'yemen', 'levant'], x: 'Iran, the Houthis and Hezbollah fight at the same time.' },
  { n: 'Both shores of the Red Sea', ids: ['yemen', 'horn'], x: 'The strait is closed from Arabia and from Africa.' },
  { n: 'China at sea', ids: ['scs', 'taiwan'], x: 'From a reef to the island.' },
  { n: 'Pakistan between two wars', ids: ['afpak', 'kashmir'], x: 'A nuclear power with enemies on both borders.' },
  { n: 'Russia’s neighbours', ids: ['moldova', 'georgia', 'balkans'], x: 'Three frozen conflicts thaw.' },
  { n: 'Africa’s wars join', ids: ['horn', 'congo', 'sahel'], x: 'From the desert to the great lakes.' },
  { n: 'Everything', ids: ['hormuz', 'yemen', 'cuba', 'baltic', 'taiwan', 'georgia', 'korea', 'kashmir', 'levant', 'horn', 'scs', 'afpak', 'congo', 'sahel', 'balkans', 'moldova'], x: 'The extreme case. The story tells the most important steps of each war.' }
];
into(CHANCE, 'chance'); NOWCRISES.push(...CRISES.filter(c => c.now).map(c => c.id));
