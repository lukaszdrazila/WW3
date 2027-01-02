// Windows of heightened risk for the scenarios, by month. level: 1 raised, 2 high, 3 acute.
// They mark periods when an attack or escalation would be easier or more tempting. They are not forecasts.
import { into, TIES } from './crises.js';
const w = (from, to, level, why) => ({ from, to, level, why });
export const WIN_START = '2027-01', WIN_MONTHS = 48;
export const WINDOWS = {
  baltic: [w('2027-01', '2027-03', 2, 'Missile over Finland, winter pressure on energy systems and, according to Estonia, work on old Russian airfields near its border. Since 2 January 2027 the Gulf needs the same interceptor missiles. In September 2026 Danish military intelligence saw a low but growing risk of a limited attack on a neighbouring NATO state within months, even during the war in Ukraine'), w('2027-09', '2027-11', 1, 'Polish election and the autumn exercise season'), w('2028-01', '2028-08', 2, 'If fighting in Ukraine stopped in 2027, this would match the Danish estimate of about two years or less for a regional war around the Baltic Sea'), w('2028-09', '2029-12', 3, 'The German chief of defence names 2029 as the year by which Russia could attack NATO, possibly earlier. The US election and transition fall into the same period')],
  taiwan: [w('2027-03', '2027-05', 2, 'First calm season in the Strait and the by-elections of 13 March'), w('2027-08', '2027-10', 2, 'Centenary of the Chinese army on 1 August 2027, target date for its readiness, and the second calm season'), w('2028-01', '2028-05', 3, 'Presidential election in January and inauguration on 20 May 2028, together with the calm season'), w('2028-10', '2029-01', 3, 'Calm season, US election and handover of power'), w('2029-04', '2029-05', 2, 'Calm season under a new US administration'), w('2029-09', '2029-10', 2, 'Calm season under a new US administration')],
  hormuz: [w('2027-01', '2027-06', 3, 'The large air campaign resumed on 2 January 2027. Iran fires at the Gulf states and bans tankers from their ports. Nobody knows who leads Iran if Mojtaba Khamenei is dead'), w('2027-07', '2027-12', 2, 'Unresolved nuclear programme and Houthi control of Bab al-Mandab'), w('2028-01', '2028-06', 1, 'Rebuilding of Iranian missile forces')],
  yemen: [w('2027-01', '2027-06', 3, 'Battle for Taiz with a counter-attack by the government, threats against Saudi ports, mines in the Red Sea and missiles on Jeddah and Riyadh. Since 2 January 2027 the Houthis could also enter the war on Iran’s side, as in March 2026'), w('2027-07', '2027-12', 2, 'Houthi hold on Bab al-Mandab, unless a deal is reached through Oman'), w('2028-01', '2028-12', 1, 'Unsettled control of the coast and rebuilding of missile stocks')],
  georgia: [w('2027-05', '2027-10', 1, 'Mountain passes are open and mass protests go on, but Russian troops are tied down in Ukraine'), w('2028-05', '2028-11', 2, 'Georgian parliamentary election in October 2028. If fighting in Ukraine has stopped by then, Russian forces are free'), w('2029-05', '2029-10', 1, 'Open passes and a rebuilt Russian army')],
  cuba: [w('2027-01', '2027-03', 3, 'Aftermath of the strikes of 28 December 2026 and threats of further attacks. The new war against Iran ties US forces down, and Congress wants to vote on both wars from 3 January'), w('2027-04', '2027-11', 2, 'Fuel shortage, possible collapse of the regime and migration'), w('2028-09', '2028-11', 1, 'US presidential campaign')],
  korea: [w('2027-01', '2027-02', 1, 'Two new units with mobile long-range missiles are to start combat duty in January 2027, according to Kim Jong Un'), w('2027-03', '2027-04', 2, 'Spring US–South Korean exercises and new measures adopted by the North’s party plenum'), w('2027-08', '2027-09', 1, 'Summer exercise Ulchi Freedom Shield'), w('2028-03', '2028-04', 2, 'Spring exercises and the South Korean parliamentary election in April 2028'), w('2028-08', '2028-12', 1, 'US election and doubts about its commitment'), w('2029-03', '2029-04', 1, 'Spring exercises')],
  kashmir: [w('2027-04', '2027-06', 2, 'Snow melts in the passes and infiltration rises, anniversary of the 2025 clash'), w('2027-09', '2027-11', 1, 'Dry season after the monsoon suits ground operations'), w('2028-04', '2028-06', 2, 'Snowmelt season'), w('2028-10', '2029-05', 2, 'Campaign before the Indian general election in spring 2029')]
};
export const WIN_SRC = [['UK Defence Journal on the Danish assessment, Sep 2026', 'https://ukdefencejournal.org.uk/danish-intelligence-warns-russia-could-attack-nato/'], ['Kyiv Independent on the Danish time frames, Feb 2025', 'https://kyivindependent.com/russia-may-find-opportunity-to-launch-large-scale-war-on-europe-within-5-years-danish-intelligence-warns'], ['Ukrainska Pravda on the German estimate, May 2026', 'https://www.pravda.com.ua/eng/news/2026/05/15/8034766/'], ['News1 on the 2027 debate about Taiwan', 'https://www.news1.kr/en/world/1000019960']];

// How one crisis raises the risk of another once it has broken out: [from, to, points in its last phase, why].
// Used by assets/sim.js. The points are an editorial estimate.
export const LINKS = [
  ['taiwan', 'korea', 35, 'US forces and ammunition are tied down and Pyongyang may use the moment'],
  ['taiwan', 'baltic', 30, 'US ships, aircraft and air defence leave for the Pacific and Moscow faces a weaker NATO'],
  ['taiwan', 'hormuz', 12, 'The US Navy has to leave the Gulf and Iran gains room'],
  ['taiwan', 'kashmir', 12, 'China may tie India down on the Himalayan border and Pakistan can use it'],
  ['baltic', 'taiwan', 28, 'The United States fights in Europe, which opens a window for Beijing'],
  ['baltic', 'korea', 20, 'North Korea is bound to Russia by treaty and US reserves are in Europe'],
  ['baltic', 'hormuz', 10, 'Allies withdraw ships and air defence from the Middle East'],
  ['baltic', 'cuba', 8, 'Moscow looks for pressure close to the United States'],
  ['hormuz', 'taiwan', 20, 'Carriers and interceptor missiles are tied down in the Gulf'],
  ['hormuz', 'baltic', 16, 'Shortage of air defence missiles, while expensive oil pays for Russia’s army'],
  ['hormuz', 'kashmir', 14, 'Pakistan is drawn in by the Mecca Defence Alliance and India loses oil supplies'],
  ['hormuz', 'korea', 8, 'US attention and air defence are elsewhere'],
  ['hormuz', 'yemen', 26, 'Iran arms the Houthis and both strike Gulf oil exports at the same time'],
  ['hormuz', 'georgia', 4, 'Western attention is in the Gulf'],
  ['yemen', 'hormuz', 26, 'Both straits are at stake and Iran gains a second front against Saudi Arabia'],
  ['yemen', 'kashmir', 8, 'Pakistan has to send forces to Saudi Arabia under the Mecca Defence Alliance'],
  ['yemen', 'baltic', 8, 'Interceptor missiles go to Saudi Arabia instead of Europe'],
  ['yemen', 'taiwan', 8, 'US warships escort traffic in the Red Sea'],
  ['taiwan', 'yemen', 10, 'US warships leave the Red Sea'],
  ['kashmir', 'yemen', 10, 'Pakistan withdraws its troops from Saudi Arabia'],
  ['georgia', 'baltic', 18, 'A weak Western answer encourages Moscow, as after 2008'],
  ['georgia', 'hormuz', 6, 'Oil and gas from the Caspian stop flowing to Turkey'],
  ['baltic', 'georgia', 14, 'Russia secures its southern flank while NATO is tied down'],
  ['taiwan', 'georgia', 14, 'Washington has no forces or attention left for the Caucasus'],
  ['cuba', 'georgia', 10, 'Moscow claims its own sphere of influence'],
  ['cuba', 'taiwan', 12, 'A US blockade gives Beijing a precedent for its own'],
  ['cuba', 'baltic', 10, 'Moscow points to a US sphere of influence and claims its own'],
  ['korea', 'taiwan', 30, 'US forces in Korea and Japan are engaged'],
  ['korea', 'baltic', 14, 'US reserves go to Asia'],
  ['kashmir', 'hormuz', 12, 'Pakistan withdraws its troops from Saudi Arabia'],
  ['kashmir', 'taiwan', 8, 'India drops out as a counterweight to China']
];
into(WINDOWS, 'windows'); LINKS.push(...TIES.map(t => t.slice(0, 4)));
