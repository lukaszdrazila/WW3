// The baseline: where things are heading from today. Refreshed daily together with conflicts.js.
// {id} in a text is replaced by the current price of that market from data/markets.json.
export const NOWCRISES = ['hormuz', 'yemen', 'cuba']; // already under way in their first phase
export const OUTLOOK = [
  'The most likely start of 2027 is more of the same. Traders give a ceasefire in Ukraine {ua-truce} by the end of the year. The danger is highest where shooting has only paused: the chance that US air strikes on Iran resume by the end of January is {ir-strike}, for Cuba it is {cu-strike}.',
  'The Red Sea moves fastest. Taiz may fall by March ({ye-taiz}), and the question is whether Aden follows ({ye-aden}). A new war between large powers stays unlikely in any single month, but every war that ties the United States down makes it more likely.'
];
// p = chance of a flare-up in 2027. m = market that sets it directly, otherwise an editorial estimate next to the listed markets. grow = chance per quarter that a flare-up reaches the next phase, an editorial estimate. cfr = likelihood in the CFR survey for 2027.
export const CHANCE = {
  hormuz: { p: .8, grow: 0.2, see: ['ir-strike', 'ir-inv', 'ir-hormuz'], cfr: 'high', what: 'US or Israeli strikes resume or the fighting at sea spreads' },
  yemen: { p: .7, grow: 0.3, see: ['ye-taiz', 'ye-aden'], cfr: 'high', what: 'the fall of Taiz opens the way to Aden' },
  cuba: { p: .6, grow: 0.15, see: ['cu-strike', 'cu-regime'], cfr: 'moderate', what: 'a second US strike or a full blockade' },
  baltic: { p: .4, grow: 0.08, m: 'ru-eu', see: ['ru-inv', 'na-art4'], cfr: 'low', what: 'a Russian strike that hits the territory of an EU state' },
  kashmir: { p: .2, grow: 0.2, see: ['in-pk'], cfr: 'moderate', what: 'new strikes between India and Pakistan' },
  taiwan: { p: .13, grow: 0.3, m: 'cn-block', see: ['cn-inv'], cfr: 'moderate', what: 'China blocks traffic to the island for at least a day' },
  georgia: { p: .06, grow: 0.3, see: ['ru-inv'], cfr: null, what: 'Russia annexes South Ossetia or uses force again' },
  korea: { p: .04, grow: 0.2, see: [], cfr: 'low', what: 'a deadly clash on the border of the two Koreas' }
};
export const CFR = ['CFR, Conflicts to Watch in 2027', 'https://www.cfr.org/reports/conflicts-to-watch-in-2027'];
export const COMBOS = [
  { n: 'Two straits', ids: ['hormuz', 'yemen'], x: 'Hormuz and Bab al-Mandab close together.' },
  { n: 'Two fronts for Washington', ids: ['taiwan', 'baltic'], x: 'Asia and Europe need the same ships and missiles.' },
  { n: 'Russia moves on', ids: ['georgia', 'baltic'], x: 'First the weakest neighbour, then the alliance.' },
  { n: 'Asia in crisis', ids: ['taiwan', 'korea', 'kashmir'], x: 'Three nuclear flashpoints influence each other.' },
  { n: 'Spheres of influence', ids: ['cuba', 'georgia', 'taiwan'], x: 'Each great power claims its own backyard.' },
  { n: 'Everything', ids: ['hormuz', 'yemen', 'cuba', 'baltic', 'taiwan', 'georgia', 'korea', 'kashmir'], x: 'The extreme case.' }
];
