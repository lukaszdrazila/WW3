// The baseline: where things are heading from today. Refreshed daily together with conflicts.js.
// {id} in a text is replaced by the current price of that market from data/markets.json.
import { CRISES, into } from './crises.js';
export const NOWCRISES = ['hormuz', 'yemen', 'cuba']; // already under way in their first phase
export const OUTLOOK = [
  'The year begins with a large war in the Gulf. The United States and Israel have been bombing Iran since 2 January, and Iran fires at its neighbours and keeps tankers away. For traders the chance that Mojtaba Khamenei no longer leads Iran by the end of January is {ir-leader}, and the chance of the highest oil price ever in 2027 is {ir-strike}. A ceasefire in Ukraine by the end of the year stands at {ua-truce}, another US strike on Cuba in January at {cu-strike}.',
  'The next question is who joins. Hezbollah and the Houthis have condemned the strikes and had not opened fire by midday on 2 January. In Yemen Taiz may fall by March ({ye-taiz}), and Aden could follow ({ye-aden}). A new war between large powers stays unlikely in any single month, but every war that ties the United States down makes it more likely.'
];
// what = the event meant by a flare-up. grow = chance per quarter that it reaches the next phase, an editorial estimate. see = markets next to it. The chance itself (p) is set by content/estimates.js.
export const CHANCE = {
  hormuz: { p: 0, grow: 0.2, see: ['ir-strike', 'ir-leader', 'ir-inv', 'ir-hormuz'], what: 'oil and gas exports from the Gulf stop for weeks or US troops land on an Iranian island' },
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
