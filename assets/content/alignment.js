// How alignment works: every country gets a score from -100 (Core Red) to +100 (Core Blue).
// The score is a plain sum of dated components: treaties, the same three objective indicators for
// everyone, and hand-written adjustments with a reason. Because every component has a date, the map
// can be played back and the 12-month trend is simply today's score minus the score a year ago.
const L = s => s.trim().split(/\s+/);

export const BANDS = [
  { id: 'red', name: 'Core Red', min: -Infinity, fill: '#a92e39', text: 'Russia since its attack on Ukraine, and states tied to it by a treaty or a war against the West' },
  { id: 'lightred', name: 'Light Red', min: -54, fill: '#d4746f', text: 'Close partner of Russia, China or Iran' },
  { id: 'leanred', name: 'Lean Red', min: -24, fill: '#efc0b6', text: 'Balances, but more pulls it towards red' },
  { id: 'neutral', name: 'Neutral', min: -9, fill: '#f0f1ec', text: 'Neutral, non-aligned or evenly pulled' },
  { id: 'leanblue', name: 'Lean Blue', min: 10, fill: '#c3daee', text: 'Balances, but more pulls it towards blue' },
  { id: 'lightblue', name: 'Light Blue', min: 25, fill: '#76a9dc', text: 'Close partner of the West, often without a defence guarantee' },
  { id: 'blue', name: 'Core Blue', min: 55, fill: '#285cac', text: 'Treaty ally or pillar of the Western network' }
];
export const bandOf = s => [...BANDS].reverse().find(b => s >= b.min);

const NATO = L('ALB BEL BGR CAN HRV CZE DNK EST FIN FRA DEU GRC HUN ISL ITA LVA LTU LUX MNE NLD MKD NOR POL PRT ROU SVK SVN ESP SWE TUR GBR USA');
const EU = L('AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE');

// w = weight in the score. joined/left override dates for single members.
export const PACTS = [
  { id: 'nato', name: 'NATO', kind: 'Collective defence', side: 'blue', since: '1949', w: 62, members: NATO, joined: { FIN: '2023-04-04', SWE: '2024-03-07' }, text: 'Article 5: an armed attack on one ally is considered an attack on all. Each ally decides what action it takes.' },
  { id: 'eu', name: 'European Union', kind: 'Mutual assistance', side: 'blue', since: '1993', w: 22, members: EU, text: 'Article 42(7) obliges members to aid a member under armed attack, without prejudice to the neutrality of some of them.' },
  { id: 'us-asia', name: 'US treaty allies in Asia-Pacific', kind: 'Bilateral defence', side: 'blue', since: '1951', w: 58, weights: { USA: 0, THA: 30 }, members: L('USA JPN KOR PHL AUS THA'), text: 'Separate US treaties with Japan, South Korea, the Philippines and Australia (ANZUS). Thailand is covered by the Manila Pact and the looser Thanat–Rusk communiqué.' },
  { id: 'aukus', name: 'AUKUS', kind: 'Technology and submarines', side: 'blue', since: '2021', w: 8, members: L('AUS GBR USA'), text: 'Nuclear-powered submarines for Australia and shared advanced capabilities. Not a mutual defence treaty.' },
  { id: 'fveyes', name: 'Five Eyes', kind: 'Intelligence', side: 'blue', since: '1946', w: 8, members: L('AUS CAN NZL GBR USA'), text: 'Signals intelligence sharing among five English-speaking states.' },
  { id: 'quad', name: 'Quad', kind: 'Consultative', side: 'blue', since: '2017', w: 6, members: L('AUS IND JPN USA'), text: 'Consultation and naval exercises in the Indo-Pacific. It carries no defence obligation.' },
  { id: 'jef', name: 'Joint Expeditionary Force', kind: 'Rapid reaction', side: 'blue', since: '2014', w: 3, members: L('GBR DNK EST FIN ISL LVA LTU NLD NOR SWE'), joined: { ISL: '2021-04-20' }, text: 'UK-led northern European force that can act without a NATO decision.' },
  { id: 'fpda', name: 'Five Power Defence Arrangements', kind: 'Consultative', side: 'blue', since: '1971', w: 8, weights: { GBR: 0, AUS: 0 }, members: L('AUS GBR MYS NZL SGP'), text: 'Duty to consult if Malaysia or Singapore is attacked.' },
  { id: 'cofa', name: 'Compacts of Free Association', kind: 'US defence responsibility', side: 'blue', since: '1986', w: 45, weights: { USA: 0 }, members: L('USA FSM MHL PLW'), text: 'The United States is responsible for the defence of three Pacific island states.' },
  { id: 'mnna', name: 'Major non-NATO allies of the US', kind: 'US designation', side: 'blue', since: '1987', w: 15, members: L('AUS EGY ISR JPN KOR NZL JOR ARG BHR PHL TWN THA KWT MAR PAK TUN BRA COL QAT KEN SAU PER'), joined: { COL: '2022-05-23', QAT: '2022-03-10', KEN: '2024-06-24', SAU: '2026-01-13', PER: '2026-02-01' }, text: 'Privileged access to US equipment and training. It is not a security guarantee. Taiwan is treated as one without formal designation.' },
  { id: 'rio', name: 'Rio Treaty', kind: 'Collective defence', side: 'blue', since: '1947', w: 6, weights: { USA: 0 }, members: L('USA ARG BHS BRA CHL COL CRI DOM SLV GTM HTI HND PAN PRY PER TTO URY'), text: 'Inter-American assistance treaty. Legally in force, politically weak.' },
  { id: 'auspac', name: 'Australian Pacific treaties', kind: 'Bilateral defence', side: 'blue', since: '2025', w: 14, weights: { AUS: 0 }, members: L('AUS PNG FJI'), joined: { PNG: '2025-10-06', FJI: '2026-07-06' }, text: 'Pukpuk Treaty with Papua New Guinea (2025) and Ocean of Peace Alliance with Fiji (2026).' },
  { id: 'eucand', name: 'EU candidates', kind: 'Political integration', side: 'blue', since: '2004', w: 10, members: L('ALB BIH GEO MDA MNE MKD SRB TUR UKR'), joined: { UKR: '2022-06-23', MDA: '2022-06-23', BIH: '2022-12-15', GEO: '2023-12-14' }, left: { GEO: '2024-11-28' }, text: 'Candidate status brings gradual alignment with EU foreign and sanctions policy. Georgia suspended its own process in November 2024.' },
  { id: 'csto', name: 'CSTO', kind: 'Collective defence', side: 'red', since: '1992', w: -30, weights: { RUS: -8 }, members: L('RUS BLR KAZ KGZ TJK ARM'), left: { ARM: '2024-02-23' }, text: 'Russian-led treaty with an Article 4 commitment. Armenia has frozen its participation.' },
  { id: 'union', name: 'Union State', kind: 'Integrated defence', side: 'red', since: '1999', w: -15, weights: { RUS: -5 }, members: L('RUS BLR'), text: 'Russia and Belarus share a regional force grouping. Russian nuclear weapons are stationed in Belarus.' },
  { id: 'ru-nk', name: 'Russia–North Korea treaty', kind: 'Mutual defence', side: 'red', since: '2024', w: -45, from: '2024-06-19', weights: { RUS: -10 }, members: L('RUS PRK'), text: 'Article 4 promises military assistance if either is invaded. North Korean troops have fought on Russia’s side.' },
  { id: 'cn-nk', name: 'China–North Korea treaty', kind: 'Mutual defence', side: 'red', since: '1961', w: -35, weights: { CHN: -10, PRK: -20 }, members: L('CHN PRK'), text: 'China’s only mutual defence treaty.' },
  { id: 'ru-ir', name: 'Russia–Iran partnership', kind: 'Strategic partnership', side: 'red', since: '2025', w: -25, from: '2025-01-17', weights: { RUS: -8 }, members: L('RUS IRN'), text: 'Covers military and technical cooperation but has no mutual defence clause.' },
  { id: 'sco', name: 'Shanghai Cooperation Organisation', kind: 'Security cooperation', side: 'red', since: '2001', w: -12, members: L('CHN RUS IND PAK KAZ KGZ TJK UZB IRN BLR'), joined: { IRN: '2023-07-04', BLR: '2024-07-04' }, text: 'Political and security forum centred on China and Russia. No defence obligation, and India and Pakistan are both members.' },
  { id: 'brics', name: 'BRICS', kind: 'Political and economic', side: 'red', since: '2009', w: -10, members: L('BRA RUS IND CHN ZAF EGY ETH IRN ARE IDN'), joined: { EGY: '2024-01-01', ETH: '2024-01-01', IRN: '2024-01-01', ARE: '2024-01-01', IDN: '2025-01-06' }, text: 'Forum of large emerging economies. No military dimension.' },
  { id: 'aes', name: 'Alliance of Sahel States', kind: 'Collective defence', side: 'red', since: '2023', w: -20, from: '2023-09-16', members: L('MLI BFA NER'), text: 'Mutual defence among three military governments that expelled French forces and turned to Russia.' },
  { id: 'mecca', name: 'Mecca Defence Alliance', kind: 'Collective defence', side: 'other', since: '2026', w: 0, from: '2026-08-07', members: L('PAK SAU TUR'), text: 'Signed on 7 August 2026 with an Article 5 style clause, building on the 2025 Saudi–Pakistani agreement. It links a NATO member, a nuclear state and the Gulf’s largest military power.' },
  { id: 'mmdc', name: 'Multinational Maritime Defense Coalition', kind: 'Maritime security', side: 'other', since: '2026', w: 0, from: '2026-07-30', members: L('BHR BGD COM DJI EGY JOR KWT MDV PAK QAT SAU SOM SDN TUR YEM'), text: 'Riyadh-based coalition to keep the Red Sea, Bab al-Mandab and Gulf of Aden open against Houthi attacks.' },
  { id: 'gcc', name: 'GCC Unified Military Command', kind: 'Collective defence', side: 'other', since: '1984', w: 0, members: L('BHR KWT OMN QAT SAU ARE'), text: 'Joint command of the Gulf monarchies, formerly the Peninsula Shield Force.' },
  { id: 'shusha', name: 'Turkey–Azerbaijan (Shusha)', kind: 'Mutual assistance', side: 'other', since: '2021', w: 0, members: L('TUR AZE'), text: 'Mutual assistance if either is attacked by a third state.' }
];

// The same three indicators for every UN member.
export const INDICATORS = [
  { from: '2022-03-02', w: -15, text: 'Voted against the UN resolution condemning the invasion of Ukraine (2 March 2022)', list: L('BLR PRK ERI RUS SYR') },
  { from: '2022-03-02', w: -4, text: 'Abstained on the UN resolution condemning the invasion of Ukraine (2 March 2022)', list: L('DZA AGO ARM BGD BOL BDI CAF CHN COG CUB SLV GNQ IND IRN IRQ KAZ KGZ LAO MDG MLI MNG MOZ NAM NIC PAK SEN ZAF SSD LKA SDN TJK UGA TZA VNM ZWE') },
  { from: '2022-03-02', w: -2, text: 'Did not take part in the UN vote on the invasion of Ukraine (2 March 2022)', list: L('AZE BFA CMR SWZ ETH GIN GNB MAR TGO TKM UZB VEN') },
  { from: '2022-03-02', w: 8, text: 'Voted for the UN resolution condemning the invasion of Ukraine (2 March 2022)', rest: true },
  { from: '2022-03-15', w: 10, text: 'Joined the sanctions against Russia', list: [...EU, ...L('USA GBR CAN NOR ISL LIE CHE MCO SMR AND ALB MNE MKD UKR JPN KOR AUS NZL SGP TWN KOS')] },
  { from: '2025-01-01', w: 10, text: 'Applies EU sanctions packages as a candidate country', list: L('MDA') },
  { w: 10, text: 'Hosts a significant US military presence', list: L('QAT BHR KWT ARE JOR SAU OMN DJI SGP KEN GRL') },
  { w: -10, text: 'Hosts Russian or Chinese military forces', list: L('BLR TJK KGZ ARM MLI BFA NER CAF GNQ KHM') },
  { w: 8, text: 'Recognises Taiwan diplomatically', list: L('GTM HTI PRY BLZ SWZ MHL PLW TUV KNA LCA VCT VAT') }
];
export const NOT_UN = L('TWN KOS VAT PSE CYN ESH ABK SOS PMR SLD HOU RSF LNA');

// [date or null, change, reason, source]. null = long-standing baseline.
const R = (l, u) => [l, u];
export const ADJ = {
  USA: [[null, 20, 'Leading military power and guarantor of most Western treaties']],
  CAN: [['2026-12-10', -1, 'Created its own foreign intelligence service to reduce dependence on the US. It stays firmly inside NATO', null], ['2026-12-31', -1, 'The United States raises its tariff on Canadian cars to 35 %, Ottawa speaks of retaliation', R('Yahoo Finance', 'https://finance.yahoo.com/economy/policy/articles/trump-raises-tariffs-canadian-cars-162821900.html')]],
  DNK: [['2026-12-03', 0, 'Signed up to cooperation with France’s nuclear deterrent, a sign that Europeans hedge against reduced US guarantees', R('Reuters, 3 Dec 2026', '')]],
  TUR: [[null, -24, 'Buys and trades across blocs, stays outside sanctions on Russia'], ['2026-08-07', -4, 'Co-founded the Mecca Defence Alliance with Saudi Arabia and Pakistan, which adds an axis of its own'], ['2026-12-30', 4, 'Gave up its Russian S-400 air defence, the main obstacle to buying US F-35 aircraft', R('Modern Diplomacy', 'https://moderndiplomacy.eu/2026/12/30/turkey-confirms-russian-s-400-missile-systems-have-left-the-country/')]],
  HUN: [[null, -38, 'The Orbán government kept close ties with Moscow and Beijing and blocked EU aid to Ukraine'], ['2026-04-12', 30, 'Péter Magyar’s Tisza party won a two-thirds majority and ended 16 years of Orbán rule']],
  SVK: [['2023-10-25', -24, 'The Fico government ended state military aid to Ukraine and keeps contacts with Moscow']],
  CZE: [['2025-12-15', -6, 'The Babiš government relies on SPD and Motorists, which are sceptical of military support for Ukraine']],
  BGR: [['2026-05-08', -14, 'Rumen Radev, a critic of arming Ukraine, became prime minister']],
  SRB: [[null, -16, 'Military neutrality, Chinese and Russian arms and no sanctions on Russia'], ['2026-12-27', 4, 'Student List candidate Radomir Saičić won the presidency by a landslide. His foreign policy still has to show']],
  UKR: [[null, 30, 'Western orientation and partnership with NATO'], ['2022-02-24', 42, 'At war with Russia, armed and financed by Western states, but without a NATO guarantee']],
  MDA: [[null, 8, 'EU membership is a constitutional goal. Neutrality remains in the constitution'], ['2025-09-28', 8, 'The pro-European PAS kept its parliamentary majority']],
  GEO: [[null, 22, 'Western orientation since 2003 and Russian occupation of two regions'], ['2024-10-26', -30, 'Georgian Dream halted EU accession talks and moved closer to Moscow after the disputed election']],
  KOS: [[null, 52, 'Security depends on NATO’s KFOR mission and the United States']],
  BIH: [[null, 14, 'EU stabilisation force on its territory. Republika Srpska blocks NATO membership']],
  CHE: [[null, 10, 'Economically integrated with the West, permanently neutral in war']],
  AUT: [[null, -4, 'Constitutional neutrality rules out joining a military alliance']],
  IRL: [[null, -4, 'Policy of military neutrality']], MLT: [[null, -4, 'Constitutional neutrality']],
  LIE: [[null, 20, 'Defence and foreign policy tied to Switzerland and the EEA']], MCO: [[null, 40, 'Defended by France under treaty']], SMR: [[null, 30, 'Defended in practice by Italy']], AND: [[null, 36, 'Defended by France and Spain']], VAT: [[null, 4, 'Neutral under the Lateran Treaty']], ISL: [],
  JPN: [['2025-10-21', 2, 'The Takaichi government accelerated rearmament and linked Japan’s security to Taiwan']],
  KOR: [['2025-06-04', -5, 'President Lee Jae Myung combines the US alliance with a more conciliatory line towards Beijing and Pyongyang']],
  TWN: [[null, 48, 'The Taiwan Relations Act provides for US arms, but there is no automatic defence commitment'], ['2024-05-20', 4, 'President Lai Ching-te strengthened defence and Western ties'], ['2026-12-27', -9, 'Donald Trump described Taiwan as part of China, which weakens the credibility of US support', R('Reuters', 'https://www.reuters.com/world/china/trump-calls-taiwan-part-china-social-media-post-2026-12-28/')], ['2026-12-30', 2, 'A new US law speeds up arms sales to the island', R('Focus Taiwan', 'https://focustaiwan.tw/politics/202612310005')]],
  PHL: [['2022-06-30', 4, 'The Marcos government opened more bases to US forces']],
  THA: [[null, -14, 'Large purchases of Chinese arms and joint exercises with the PLA']],
  NZL: [[null, 16, 'Close defence ties with Australia. ANZUS obligations with the US have been suspended since 1986']],
  SGP: [[null, 2, 'Close US defence partner that avoids choosing between Washington and Beijing']],
  IND: [[null, 14, 'Strategic autonomy with growing US, French and Israeli defence ties'], ['2025-08-27', -8, 'US tariffs over Russian oil pushed Delhi to repair ties with Beijing and Moscow']],
  PAK: [[null, -34, 'China supplies most of its major arms and co-operates on nuclear and port projects'], ['2026-04-07', 8, 'Mediated between Washington and Tehran and hosted the Islamabad Talks'], ['2026-08-07', 4, 'Joined Turkey and Saudi Arabia in the Mecca Defence Alliance']],
  VNM: [[null, 3, '“Four nos” policy: no alliances, no foreign bases']], IDN: [[null, 0, 'Traditional non-alignment']], MYS: [[null, -6, 'Neutral line, growing ties with China']],
  LAO: [[null, -22, 'Heavily indebted to China']], KHM: [[null, -22, 'China rebuilt and uses the Ream naval base']],
  MMR: [['2021-02-01', -40, 'The junta depends on Russian and Chinese arms and diplomatic cover']],
  BGD: [], NPL: [[null, -4, 'Balances between India and China']], LKA: [[null, -2, 'Port debt to China, security ties with India']],
  CHN: [[null, -4, 'Rival of the US-led order, main buyer of Iranian oil'], [null, 14, 'Depends on Western markets, technology and open sea lanes'], ['2026-05-14', 6, 'Truce with the United States after Donald Trump’s visit to Beijing', R('Al Jazeera, 29 Dec 2026', 'https://www.aljazeera.com/news/2026/12/29/chinas-wang-slams-us-attack-on-cuba-but-hails-historic-year-in-us-ties')], ['2026-12-23', 1, 'Trade truce with the United States extended until 10 July 2027', R('ITV News', 'https://www.itv.com/news/2026-12-23/chinas-commerce-ministry-confirms-china-us-trade-truce-will-extend-for-6-months-until-july')], ['2027-01-01', -2, 'A US law tightens the limits on chip exports to China, and Beijing announces countermeasures', R('Fortune, 28 Dec 2026', 'https://fortune.com/2026/12/28/asian-chip-stocks-slide-trump-export-control-bill/')]],
  RUS: [[null, -16, 'Military pressure on its neighbours and occupation of Crimea since 2014'], ['2022-02-24', -40, 'Full-scale invasion of Ukraine, the event that created the red core']],
  PRK: [['2024-10-23', -10, 'Sent troops and ammunition to Russia’s war and fought in the Kursk region, but is not itself openly at war with Ukraine']],
  IRN: [[null, -14, 'Hostile to the US and Israel, supplier of drones to Russia'], ['2026-02-28', -35, 'Openly at war with the United States, a NATO member, and with Israel']],
  BLR: [['2022-02-24', -5, 'Staging ground for the invasion of Ukraine, without sending its own army'], ['2025-12-13', 6, 'Released 123 prisoners in return for relief from US sanctions', R('PBS, 13 Dec 2025', 'https://www.pbs.org/newshour/world/belarus-frees-prominent-political-prisoners-as-u-s-lifts-sanctions-on-countrys-potash-exports')]],
  CUB: [[null, -38, 'Long security ties with Russia and China, but no defence treaty'], ['2026-12-28', -10, 'US air strikes on Havana. Cuba broke off diplomatic relations', R('Reuters', 'https://www.reuters.com/world/americas/us-prepared-cuba-retaliation-that-never-came-2026-12-28/')]],
  VEN: [[null, -52, 'Russian arms, Chinese loans, Cuban security personnel'], ['2026-01-03', 46, 'US forces removed Nicolás Maduro. The acting government works with Washington']],
  NIC: [[null, -34, 'Ortega and Murillo host Russian training and surveillance facilities']],
  BOL: [[null, -20, 'Two decades of MAS governments close to Russia, Iran and Cuba'], ['2025-11-08', 22, 'President Rodrigo Paz restored ties with Washington']],
  COL: [['2022-08-07', -10, 'President Petro joined the Belt and Road Initiative and clashed with Washington'], ['2026-08-07', 16, 'President de la Espriella returned to the US line and broke off relations with Cuba and Nicaragua']],
  ARG: [['2023-12-10', 20, 'President Milei rejected BRICS membership and applied for NATO global partner status']],
  BRA: [[null, -12, 'Independent line, seeks peace mediation and trade with China']], MEX: [[null, 6, 'Economically tied to the US through USMCA, non-interventionist abroad']],
  CHL: [['2026-03-11', 8, 'President José Antonio Kast aligned the country with Washington']], ECU: [[null, 6, 'Security cooperation with the US against cartels']], SLV: [[null, 14, 'President Bukele is a close partner of the Trump administration']],
  HND: [['2026-01-27', 8, 'President Nasry Asfura, backed by Donald Trump, took office']], PER: [['2026-07-28', 4, 'President Keiko Fujimori took office. China’s Chancay port remains a counterweight']], GUY: [[null, 12, 'Relies on US support against Venezuela’s claim to Essequibo']], PAN: [[null, 8, 'Left the Belt and Road Initiative and allowed US deployments near the canal']], DOM: [[null, 6, 'Cooperates with the US on Cuba and Haiti']],
  ISR: [[null, 46, 'Closest US military partner in the Middle East, without a treaty'], ['2026-02-28', 6, 'Fights Iran jointly with the United States']],
  SAU: [[null, -4, 'Oil coordination with Russia, trade with China'], ['2026-07-13', 6, 'In open conflict with the Iran-backed Houthis'], ['2027-01-02', 2, 'Hit by Iranian missiles. Twelve people died from debris, according to Saudi civil defence', R('AP via Local 10', 'https://www.local10.com/news/2027/01/02/us-and-israel-target-irans-leaders-as-iranian-drone-debris-kills-12-in-saudi-arabia/')]],
  ARE: [[null, 10, 'French and US bases, partner in the Abraham Accords'], ['2027-01-02', 1, 'Hit by Iranian missiles and condemned the attack', R('France 24', 'https://www.france24.com/en/uae-condemns-unprovoked-iranian-agression-after-missile-debris-kills-one')]], QAT: [['2025-10-01', 10, 'US executive order pledging to defend Qatar']], BHR: [[null, 8, 'Home port of the US Fifth Fleet']], KWT: [['2027-01-02', 1, 'Hit by Iranian missiles and drones in the new round of the war', R('AP via Local 10', 'https://www.local10.com/news/2027/01/02/us-and-israel-target-irans-leaders-as-iranian-drone-debris-kills-12-in-saudi-arabia/')]], OMN: [[null, -4, 'Traditional mediator with Iran']], JOR: [],
  EGY: [[null, -2, 'US military aid alongside Russian and Chinese arms']], MAR: [[null, 10, 'US recognition of Western Sahara and ties with Israel']], DZA: [[null, -14, 'Russia is its main arms supplier']],
  SYR: [[null, -50, 'The Assad regime depended on Russia and Iran'], ['2024-12-08', 58, 'Assad fell. The new government works with Turkey, the Gulf and Washington']],
  IRQ: [[null, 6, 'US advisers and Iran-backed militias in one state']], LBN: [[null, 0, 'The army is Western-funded, Hezbollah is backed by Iran']], YEM: [[null, 4, 'The recognised government is backed by Saudi Arabia, the north is held by the Iran-backed Houthis']],
  AFG: [['2021-08-15', -20, 'The Taliban government is recognised by Russia'], ['2026-02-27', -2, 'At war with Pakistan']], PSE: [[null, 6, 'The Palestinian Authority depends on European and Arab aid'], [null, -8, 'Diplomatic support from Russia and China, Hamas backed by Iran']],
  KAZ: [[null, 32, 'Multi-vector policy, refuses to recognise Russian annexations']], KGZ: [[null, 12, 'Trade with the West, used to bypass sanctions']], TJK: [[null, 8, 'Cooperates with China and the West as well as Russia']], UZB: [[null, 8, 'Outside CSTO, opening to the West']], TKM: [[null, 0, 'Permanent neutrality']],
  ARM: [[null, 0, 'Russian base in Gyumri'], ['2024-02-23', 12, 'Froze participation in the CSTO'], ['2025-08-08', 10, 'Peace declaration with Azerbaijan in Washington and an EU accession law']],
  AZE: [[null, 0, 'Alliance with Turkey, energy exports to Europe'], ['2025-08-08', 6, 'Washington peace declaration and worsening ties with Moscow']], MNG: [[null, 6, '“Third neighbour” policy between Russia and China']],
  ERI: [[null, -14, 'Sides with Russia in the UN']], ETH: [['2026-12-27', -2, 'Declared an aggressor by Sudan over RSF attacks from its territory']], SDN: [[null, -6, 'Offers Russia a Red Sea base, armed by several outside powers']], ZAF: [[null, -5, 'Naval exercises with Russia and China, disputes with Washington']],
  ZWE: [[null, -14, 'Sanctioned by the West, Chinese investment and arms']], CAF: [[null, -14, 'Russian mercenaries protect the government']], MLI: [[null, -6, 'Russia’s Africa Corps replaced French and UN forces']], BFA: [[null, -6, 'Russian instructors, French forces expelled']], NER: [['2023-07-26', -10, 'Junta ended US and French basing']],
  COD: [['2025-12-04', 8, 'Minerals and security arrangement with Washington']], RWA: [[null, -4, 'Sanctioned over its support for M23']], SOM: [[null, 10, 'US and Turkish military support']], NGA: [[null, 4, 'Works with US forces against jihadists']], AGO: [[null, 6, 'Moved from Russian to US partnership through the Lobito corridor']], GHA: [[null, 4, 'Western security partner in the Gulf of Guinea']], LBY: [[null, -6, 'Turkish forces in the west, Russian forces in the east']], TCD: [[null, -4, 'Ended French basing in 2025']], SEN: [[null, 4, 'Ended French basing, keeps Western economic ties']]
};

// Two open questions decide where China stands. Each is a 0 to 100 index made of dated points, and the
// index times its weight enters the score. The profile lets the reader move both values.
export const INDEX = { CHN: [
  { id: 'russia', name: 'Closeness to Russia', w: -0.3, low: 'Arm’s length', high: 'War ally', items: [
    [null, 34, 'Largest trading partner of Russia, buys almost half of its oil exports', R('Gazeta Express, May 2026', 'https://www.gazetaexpress.com/en/Energy-and-Iran-in-focus-of-Xi-Putin-meeting-talks/')],
    [null, 10, 'Joint naval and bomber patrols around Japan and Alaska'],
    ['2022-02-04', 14, '“No limits” partnership declared three weeks before the invasion'],
    ['2022-09-01', 16, 'Main source of dual-use goods for Russian arms production: electronics, optics, drone parts'],
    ['2026-12-01', 8, 'Trade up by a third to 271.8 billion USD in the first 11 months of 2026', R('bne IntelliNews, 26 Dec 2026', 'https://www.intellinews.com/gulf-war-lifts-russia-china-trade-33-4-to-271-8bn-in-11m26-as-moscows-reliance-on-beijing-deepens/')],
    [null, -5, 'Does not recognise the annexation of Crimea and other Ukrainian regions'],
    ['2022-02-24', -6, 'Denies supplying lethal weapons and has sent no troops'],
    ['2026-05-20', -3, 'Still no final deal on the Power of Siberia 2 pipeline', R('PBS, May 2026', 'https://www.pbs.org/newshour/world/putin-and-xi-hail-their-friendship-and-growing-energy-trade-at-their-meeting-in-beijing')] ] },
  { id: 'taiwan', name: 'Risk of an attack on Taiwan', w: -0.3, low: 'Status quo', high: 'Attack', items: [
    [null, 16, 'Does not renounce the use of force'],
    ['2022-08-04', 8, 'Regular large exercises around the island since 2022'],
    ['2023-02-02', 8, 'The army is to be capable of taking the island by 2027, according to US intelligence'],
    ['2025-12-29', 6, 'The Justice Mission exercise rehearsed a blockade of the main ports', R('Defense News, Jan 2026', 'https://www.defensenews.com/global/asia-pacific/2026/01/08/chinese-drill-near-taiwan-seen-as-test-run-for-blockade-message-to-us/')],
    ['2026-06-15', 5, 'Coast guard “law enforcement” patrols east of Taiwan', R('Focus Taiwan, Dec 2026', 'https://focustaiwan.tw/politics/202612010012')],
    ['2026-12-27', 6, 'Donald Trump described Taiwan as part of China, which weakens deterrence', R('Reuters', 'https://www.reuters.com/world/china/trump-calls-taiwan-part-china-social-media-post-2026-12-28/')],
    [null, -8, 'A landing would be extremely risky and would stop Chinese trade and chip supplies'],
    ['2026-03-18', -6, 'US intelligence: no plan to invade in 2027 and no fixed timeline', R('News1 on the ODNI assessment', 'https://www.news1.kr/en/world/1000019960')],
    ['2026-12-01', -2, 'Taipei sees no preparations for a large exercise', R('Focus Taiwan, 1 Dec 2026', 'https://focustaiwan.tw/politics/202612010012')] ],
    est: [['Offensive by the end of 2026, prediction market in September', '4 %', 'https://polymarketintel.com/polymarket-traders-bet-against-china-invasion-of-taiwan-by-2026-amid-geopolitical-flux/'], ['Blockade by mid-2027, Swift Centre forecasters', '9 %', 'https://antistatic.exchange/m/cn-tw-action?g=2026'], ['Invasion by the end of 2027, prediction market in July', '10 %', 'https://hugo0.com/oracle/pythia-20260719-will-china-invade-taiwan-by-december-31-2027'], ['Invasion by 2030, Metaculus community', '20 %', 'https://antistatic.exchange/m/cn-tw-action?g=2026']] }
] };

// Territories take the alignment of the state they belong to.
export const SOV = { GRL: 'DNK', FRO: 'DNK', HKG: 'CHN', MAC: 'CHN', PRI: 'USA', GUM: 'USA', ASM: 'USA', MNP: 'USA', VIR: 'USA', NCL: 'FRA', PYF: 'FRA', ATF: 'FRA', SPM: 'FRA', WLF: 'FRA', BLM: 'FRA', MAF: 'FRA', GIB: 'GBR', FLK: 'GBR', BMU: 'GBR', CYM: 'GBR', TCA: 'GBR', VGB: 'GBR', AIA: 'GBR', MSR: 'GBR', SHN: 'GBR', IOT: 'GBR', SGS: 'GBR', PCN: 'GBR', IMN: 'GBR', JEY: 'GBR', GGY: 'GBR', ABW: 'NLD', CUW: 'NLD', SXM: 'NLD', ALA: 'FIN', NFK: 'AUS', HMD: 'AUS', COK: 'NZL', NIU: 'NZL' };
export const DISPUTED = { ATA: 'Antarctica: demilitarised by the Antarctic Treaty' };

// −100 is reserved for states that are openly at war with Ukraine or a NATO member. Everyone else stops at RED_LIMIT.
export const AT_WAR = { RUS: '2022-02-24', IRN: '2026-02-28' };
export const RED_LIMIT = -95;
