// What happens on the map in each step of moments.js. Same order as MOMENTS[scenario][phase].
// f = who takes part, e = supply and economy, s = what happens to each place of the step, c = places visited by the camera (default: the first two)
// u = unit for each arrow, r = [unit, number] on the edge of the zone, x = extra actors [motion, unit, points, side, option]
//   motions: go, turn (a ship is stopped and sent back), hold (stands still, option = heading), blast (explosions, option = radius in km)
// o = land that changes hands [country, side, [[lon, lat, km], ...]] in the order in which it is taken
// w = flows [type, points, share of the way at which it is cut (0 = not cut), label]. Types: oil, gas, goods, supply, power, cable, water
// Everything is schematic and based on public knowledge.
import { into } from './crises.js';
export const FORCES = {
  taiwan: [
    [
      { f: 'Coast guard cutters and militia boats in front, navy destroyers behind them', u: ['boat'], r: ['boat',7], x: [['turn','tanker',[[124.4,26.6],[121.9,25.4]]]], e: 'Insurers raise premiums after the first inspection. Container lines skip Keelung before anybody orders them to.', w: [['goods',[[126,28.4],[123.6,26.6],[121.8,25.3]],0.62,'Container ships']], s: ['Checked','Checked'] },
      { f: 'Coast guard, minesweepers and drones, no shot fired', u: ['warship'], r: ['boat',7], x: [['turn','tanker',[[118.6,20.9],[120.2,22.45]]]], e: 'Liquefied gas arrives by ship every few days. When ships stay away, power cuts begin within two weeks.', w: [['gas',[[118.4,20.6],[119.4,21.7],[120.2,22.75]],0.6,'Liquefied gas from Qatar and Australia']], s: ['Checked','Waits for gas'] },
      { f: 'One US carrier group, fighters from Okinawa, bombers from Guam', u: ['carrier'], x: [['go','jet',[[127.8,26.3],[123.2,25]],'blue'],['go','bomber',[[144.8,13.6],[126,22.6]],'blue']], e: 'Fuel, ammunition and spare parts have to cross the whole Pacific.', w: [['supply',[[158,21.4],[144.9,13.6],[130,20],[127.8,26.2]],0,'US supplies from Hawaii']], s: ['On alert','Sails','On alert'] },
    ],
    [
      { f: 'Destroyers, submarines and aircraft on all sides', r: ['warship',12], x: [['turn','tanker',[[125,22.6],[121.8,23.9]]],['go','jet',[[119,25.6],[122.6,22.4]],'red']], e: 'Taiwan imports almost all its energy and about two thirds of its food. The factories that supply Apple and Nvidia stop first.', w: [['gas',[[118.6,20.3],[119.6,21.6],[120.3,22.55]],0.55,'Gas'],['goods',[[125.6,27.6],[123,26],[121.8,25.2]],0.5,'Containers'],['cable',[[121.6,25],[123.4,25.6],[126,27]],0.35,'Data cables']], s: ['Closed','Closed','Closed','Last port open'] },
      { f: 'Landing craft, helicopters and artillery from Xiamen', u: ['landing'], x: [['blast','',[[118.37,24.45]],'red',5]], e: 'Drinking water for the island comes through a pipe from the mainland.', w: [['water',[[118.45,24.66],[118.42,24.55],[118.37,24.47]],0.5,'Water pipe']], o: [['TWN','red',[[118.31,24.46,6],[118.4,24.46,8],[118.25,24.43,5]]]], s: ['Captured','Assembly area'] },
      { f: 'Ballistic missiles, cruise missiles and drones in several waves', u: ['missile','drone'], x: [['hold','gun',[[120.75,24.62]],'blue',180]], e: 'About nine in ten of the most advanced chips come from here. World markets lose their supply overnight.', w: [['power',[[120.5,24.2],[120.75,24.55],[120.97,24.8]],0.5,'Power for the chip factories']], s: ['Production stops','Under fire'] },
      { f: 'A carrier group with destroyers and submarines, facing the Chinese navy', u: ['carrier'], r: ['warship',8], x: [['go','sub',[[131,21],[123.2,22.4]],'blue']], e: 'A corridor to Hualien could bring food and fuel, but the road over the mountains is narrow.', w: [['supply',[[131,23.4],[125.5,23.7],[121.7,24]],0,'Corridor for supplies']], s: ['Holds'] },
    ],
    [
      { f: 'Amphibious ships, civilian ferries and paratroopers', u: ['landing','landing'], x: [['go','jet',[[119,25.8],[121.1,25.1]],'red'],['blast','',[[121.05,25.05]],'red',12]], e: 'Every ferry lost costs ammunition and fuel for a whole battalion on the beach.', w: [['supply',[[119.6,25.6],[120.3,25.4],[121,25.1]],0,'Chinese supplies across the strait']], o: [['TWN','red',[[121.02,25.04,7],[121.14,25.02,11],[121.25,24.97,13],[120.1,23.05,7],[120.22,23.08,12]]]], s: ['Landing','Embarks'] },
      { f: 'Mobile missile launchers, mines, sea drones and reserves', u: ['missile'], x: [['hold','truck',[[121.2,24.75],[121.05,24.55]],'blue',150],['hold','tank',[[121.38,25]],'blue',200]], e: 'The capital has food for weeks and electricity for hours.', o: [['TWN','red',[[121.32,24.99,12],[121.4,25.06,9],[120.35,23.2,16]]]], s: ['Holds','Last reserve'], c: [0] },
      { f: 'Medium-range ballistic missiles against runways and fuel tanks', u: ['missile'], x: [['hold','jet',[[127.9,26.45],[127.83,26.28]],'blue',90]], e: 'Japan loses fuel depots and the busiest air routes in Asia.', w: [['supply',[[130.4,30.2],[129,28.4],[127.9,26.6]],0.7,'Fuel from Japan']], s: ['Under fire','Under fire'] },
      { f: 'US and Japanese submarines, aircraft that hunt ships', u: ['sub'], x: [['go','warship',[[119.4,21.8],[121,21.1]],'red'],['go','jet',[[125.5,22.6],[122,21.4]],'blue']], e: 'Without a safe crossing the troops on the beach run out of ammunition within days.', w: [['supply',[[118.2,22.6],[119.9,22],[121.2,21.2]],0.65,'Chinese ships to the Pacific']], s: ['Closed','Watched'] },
    ],
  ],
  baltic: [
    [
      { f: 'A tanker of the shadow fleet that drags its anchor', u: ['tanker'], x: [['hold','boat',[[24.9,59.72]],'blue',20]], e: 'Two power cables and one gas pipe link the countries. Electricity gets more expensive the same evening.', w: [['power',[[25.35,60.25],[25.4,59.85],[25.6,59.5]],0.5,'Estlink power cables'],['gas',[[24.3,60.05],[24.2,59.7],[24.1,59.4]],0.5,'Balticconnector gas pipe'],['cable',[[24.95,60.1],[24.8,59.8],[24.75,59.5]],0.5,'Internet']], s: ['Cut','Without backup'] },
      { f: 'Jammers, radars, Iskander missiles and fighters', r: ['jet',3], x: [['hold','truck',[[21.1,54.75],[20.9,54.6]],'red',0],['hold','warship',[[19.6,54.75]],'red',200]], e: 'Ports in Gdańsk and Klaipėda handle most of the region’s trade within range of these missiles.', w: [['goods',[[17.2,55.6],[19.3,55.5],[21,55.7]],0,'Ships to Klaipėda']], s: ['Jams signals','Fleet leaves'] },
      { f: 'Ambassadors of 32 states, no soldiers yet', s: ['Consults'] },
    ],
    [
      { f: 'Soldiers without insignia, armour behind them, drones above', u: ['tank'], x: [['go','people',[[28.25,59.369],[28.17,59.382]],'red'],['hold','tank',[[28.08,59.385]],'blue',0]], e: 'A power station east of Narva burns oil shale and supplies a large part of Estonia.', o: [['EST','red',[[28.19,59.377,1.6],[28.15,59.385,2.6],[28.1,59.39,3.4]]]], s: ['Occupied','Crossing point'], c: [0] },
      { f: 'Motorised troops and artillery near Pskov', u: ['tank'], x: [['hold','gun',[[28.6,56.55]],'red',180],['hold','tank',[[26.9,56.35]],'blue',0]], e: 'The railway from Riga to Moscow crosses this region. It carries nothing now.', o: [['LVA','red',[[27.85,56.45,9],[27.6,56.5,14]]]], s: ['Under pressure','Under pressure'] },
      { f: 'About 10,000 allied soldiers in three countries, more on the way', u: ['truck'], x: [['hold','tank',[[26.3,59.15],[24.7,56.9],[24.8,54.95]],'blue',0],['go','landing',[[19.5,56.6],[23.6,57.2]],'blue']], e: 'Fuel and shells come by rail to Poland. There the track changes width and everything is reloaded.', w: [['supply',[[21,52.3],[22.9,54.1],[23.9,54.9],[24.2,56.8],[25.6,59]],0,'NATO supplies by road and rail']], s: ['Reinforced','Reinforced','Reinforced'] },
    ],
    [
      { f: 'Armour from Belarus and from Kaliningrad, rocket artillery', u: ['tank','tank'], x: [['blast','',[[23.15,54.25]],'red',14],['hold','tank',[[22.75,54]],'blue',0]], e: 'One road, one railway, one gas pipe and one power line pass here. All of them stop.', w: [['supply',[[22.4,53.6],[22.93,54.1],[23.35,54.56]],0.55,'Road and railway'],['gas',[[22.3,53.3],[23.2,54],[23.9,54.6]],0.6,'Gas pipe Poland–Lithuania']], o: [['POL','red',[[23.45,54.05,10],[23.2,54.18,14],[22.95,54.27,14]]],['LTU','red',[[23.7,54.05,12],[23.4,54.32,15],[22.85,54.4,12]]]], s: ['Under fire','Cut off'] },
      { f: 'Coastal missiles and Gripen fighters that cover the convoys', u: ['tanker'], x: [['go','jet',[[18.3,57.6],[20.4,56.9]],'blue'],['hold','warship',[[19.2,56.4]],'blue',0]], e: 'Everything the Baltic states need now arrives by sea.', w: [['supply',[[14.6,55],[17.4,55.9],[20.8,56.4]],0,'Convoys from Denmark and Germany']], s: ['Holds','Open','Open'] },
      { f: 'Polish divisions with tanks and rocket launchers, NATO aircraft', u: ['tank'], x: [['go','missile',[[21.6,53.7],[20.6,54.65]],'blue']], e: 'Kaliningrad gets food and fuel only by sea. The harbour is closed.', w: [['supply',[[24.8,59.8],[20.5,58],[19.7,54.9]],0.75,'Russian supplies from St Petersburg']], o: [['RUS','blue',[[20.6,54.42,12],[20.7,54.52,16],[21.2,54.45,16]]]], s: ['Encircled','Attacks'] },
    ],
  ],
  hormuz: [
    [
      { f: 'A carrier group, destroyers and boarding teams', u: ['warship'], r: ['warship',7], x: [['turn','tanker',[[56.5,26.6],[57.9,25.3]]]], e: 'Oil brings in most of Iran’s foreign currency. Tankers with full tanks wait at anchor.', w: [['oil',[[56.3,27],[56.7,26.4],[58.4,25.3],[60.5,24]],0.55,'Iranian oil']], s: ['Closed','Closed'] },
      { f: 'Mines, fast boats of the Revolutionary Guard, coastal missiles', u: ['boat'], x: [['turn','tanker',[[55.3,26.25],[56.35,26.52]]],['blast','',[[56.5,26.5]],'red',3]], e: 'Before the war about 20 million barrels a day passed here, a fifth of world consumption.', w: [['oil',[[54.6,26],[56,26.4],[56.55,26.45],[57,25.8]],0.6,'Gulf oil'],['gas',[[54.8,25.8],[56.1,26.3],[56.6,26.35],[57.2,25.7]],0.55,'Gas from Qatar']], s: ['Mined','Launches mines'] },
      { f: 'Israeli and US fighters, bombers and air defence batteries', u: ['jet','bomber'], x: [['blast','',[[51.73,33.72]],'blue',8],['hold','jet',[[51.5,25.25],[51.45,25.02]],'blue',40],['go','missile',[[52.4,27.6],[51.4,25.3]],'red']], e: 'Bahrain and Qatar also need this water to drink. Most of it comes from the sea and from a few plants.', s: ['Under fire','Under fire','On alert'] },
    ],
    [
      { f: 'Drones and cruise missiles against storage tanks', u: ['drone'], x: [['blast','',[[56.36,25.17]],'red',5]], e: 'The pipeline carries up to 1.8 million barrels a day around Hormuz. A second one is half built.', w: [['oil',[[53.6,23.8],[55.2,24.5],[56.33,25.15]],0.9,'Habshan–Fujairah pipeline']], s: ['Burning','Pumps stop'] },
      { f: 'Ballistic missiles and drones, against US-made air defence', u: ['missile'], x: [['blast','',[[49.68,25.94]],'red',7],['hold','truck',[[49.4,26.3]],'blue',300]], e: 'From here one pipeline leads to the Red Sea and one loading pier serves Asia. Oil jumps in price within minutes.', w: [['oil',[[49.68,25.94],[47.5,25],[45.4,24.6]],0.3,'East–West pipeline'],['oil',[[49.7,25.95],[50.1,26.6],[51.5,26.9]],0.5,'Tankers to Asia']], s: ['Burning','Under fire'] },
      { f: 'Houthi missiles and drones, fast boats in the strait', u: ['drone'], x: [['hold','boat',[[43.2,12.9],[43.5,12.4]],'red',90],['turn','tanker',[[45.8,11.9],[43.5,12.55]]]], e: 'Up to 7 million barrels a day can reach Yanbu. From there tankers have to pass either Suez or the Houthis.', w: [['oil',[[46.5,24.6],[42,24.2],[38.1,24.05]],0,'East–West pipeline'],['oil',[[38,23.8],[40.2,19],[43.2,12.8],[47,12]],0.78,'Tankers to Asia']], s: ['Under fire','Closed'] },
      { f: 'Gas carriers that wait and do not load', x: [['hold','tanker',[[51.85,26.15],[52.05,25.95],[52.2,26.25]],'other',10]], e: 'About a fifth of the world’s liquefied gas is loaded here. Europe and Asia now bid for the same ships.', w: [['gas',[[51.6,26],[53,26.2],[55,26]],0.45,'Gas to Asia and Europe']], s: ['Stops loading'] },
    ],
    [
      { f: 'Marines, helicopters and minesweepers', u: ['landing'], x: [['blast','',[[55.95,26.8]],'blue',14],['go','jet',[[57.8,25.6],[56,26.9]],'blue']], e: 'As long as the mines are there, no tanker moves.', w: [['supply',[[58.8,24.9],[57,26],[56.1,26.75]],0,'US supplies']], o: [['IRN','blue',[[56.2,26.93,10],[56,26.83,16],[55.7,26.74,16],[56.46,27.06,6]]]], s: ['Captured','Captured'] },
      { f: 'Special forces and marines, ships that have to pass the whole Gulf', u: ['landing'], x: [['go','jet',[[49.4,28.2],[50.3,29.2]],'blue']], e: 'Whoever holds the loading pier holds the income of the Iranian state.', w: [['oil',[[50.2,30],[50.3,29.5],[50.32,29.25]],0.6,'Oil from the mainland']], o: [['IRN','blue',[[50.32,29.24,6]]]], s: ['Captured','Shut down'] },
      { f: 'The last long-range missiles, US and Israeli interceptors', u: ['missile'], x: [['go','missile',[[34.9,31.9],[38.4,32.6]],'blue']], e: 'Every interceptor costs several million dollars and takes about two years to replace.', s: ['Under fire','Launches'] },
      { f: 'Pakistani brigades in Saudi Arabia, Turkish drones and ships', x: [['go','truck',[[66.5,27],[58.5,24.3]],'other'],['hold','jet',[[46.9,25.2]],'blue',0]], e: 'Pakistan buys its oil in the Gulf, Turkey a part of its gas in Iran.', w: [['gas',[[46.3,38.1],[44.2,39.6],[39.5,39.8]],0.4,'Iranian gas to Turkey']], s: ['Calls for help','Has to decide','Has to decide'] },
    ],
  ],
  yemen: [
    [
      { f: 'Houthi infantry, mortars and drones against local militias', u: ['gun','tank'], x: [['blast','',[[44.02,13.57]],'red',3]], e: 'One road over the mountain brings food into the city.', w: [['supply',[[44.5,13.1],[44.15,13.35],[44.03,13.55]],0.6,'Last road from Aden']], o: [['YEM','red',[[43.92,13.66,5],[44.12,13.63,5],[43.98,13.62,4]]]], s: ['Besieged','Fighting'] },
      { f: 'Sea drones, coastal missiles and boats', r: ['boat',5], x: [['turn','tanker',[[44.4,11.9],[43.45,12.5]]]], e: 'Before the crisis more than a tenth of world trade used this passage.', w: [['goods',[[46,12],[43.9,12.4],[43.2,13],[42,14.8]],0.45,'Europe–Asia shipping'],['cable',[[45.5,12.2],[43.7,12.5],[42.6,14]],0,'Data cables']], o: [['YEM','red',[[43.45,12.8,14],[43.35,13.1,14],[43.42,12.65,5]]]], s: ['Captured','Captured','Watches'] },
      { f: 'Saudi fighters with US-made bombs, ships off the port', u: ['jet'], x: [['blast','',[[42.95,14.8]],'blue',9],['hold','warship',[[42.4,14.9]],'blue',0]], e: 'Most food for the north is unloaded at one harbour.', w: [['goods',[[41.6,14.2],[42.4,14.6],[42.93,14.8]],0.65,'Food and fuel']], s: ['Under fire','Closed'] },
      { f: 'Ballistic missiles and long-range drones', u: ['drone','missile'], x: [['hold','truck',[[39.5,21.7]],'blue',300]], e: 'Airlines avoid the west of Saudi Arabia. Yanbu loads oil under air defence.', s: ['Under fire','Under fire'] },
    ],
    [
      { f: 'Houthi columns on two roads, fighting in the suburbs', u: ['tank'], x: [['blast','',[[45.02,12.85]],'red',4],['hold','boat',[[44.95,12.68]],'blue',180]], e: 'With Aden falls the last harbour through which the government receives aid.', w: [['supply',[[47,12.2],[45.8,12.5],[45,12.75]],0.65,'Saudi supplies by sea']], o: [['YEM','red',[[44.85,13.2,12],[44.92,13.02,11],[45,12.88,9],[44.88,12.8,7],[45.03,12.79,5]]]], s: ['Captured','Captured'] },
      { f: 'Infantry and drones in open desert', u: ['tank'], x: [['blast','',[[45.32,15.46]],'red',8]], e: 'The fields supply the only refinery and power station in the region.', w: [['oil',[[45.4,15.5],[46.2,15.2],[47.4,14.6]],0.25,'Oil to the coast']], o: [['YEM','red',[[44.95,15.55,14],[45.15,15.52,14],[45.32,15.47,11]]]], s: ['Captured'] },
      { f: 'Egyptian frigates, merchant ships that turn around', u: ['warship'], x: [['turn','tanker',[[32.55,29.8],[34.6,27.4]]]], e: 'Every ship that turns away takes tolls of several hundred thousand dollars from Egypt.', w: [['goods',[[33.6,28],[36.6,24],[39.4,19.4]],0.4,'Shipping'],['goods',[[32.4,31.4],[32.55,30],[33.4,28.2]],0.5,'Suez Canal']], s: ['Empty','Sends ships'] },
    ],
    [
      { f: 'Pakistani mountain infantry, Saudi artillery', u: ['tank'], x: [['hold','gun',[[44.15,17.55]],'blue',200],['blast','',[[43.76,16.94]],'blue',8]], e: 'Water, fuel and shells go up one valley road.', w: [['supply',[[44.2,18],[44.1,17.5],[43.85,17.1]],0,'Supplies from Najran']], o: [['YEM','blue',[[44,17.35,14],[43.88,17.15,15],[43.77,16.96,12]]]], s: ['Captured','Supply base'] },
      { f: 'Turkish drones, Saudi ships and marines', u: ['landing'], x: [['go','drone',[[41.5,15.7],[42.9,14.95]],'blue'],['blast','',[[42.97,14.8]],'blue',7]], e: 'Taking the harbour cuts off Iranian weapons and also the food for the north.', w: [['supply',[[41,16.4],[42,15.4],[42.9,14.85]],0.6,'Deliveries for the Houthis']], o: [['YEM','blue',[[42.97,14.82,10],[43.08,14.88,14],[43.02,14.65,14]]]], s: ['Captured'] },
      { f: 'Iranian missiles from the east, Houthi drones from the south', u: ['missile','drone'], x: [['blast','',[[49.7,25.95]],'red',25]], e: 'Both ends of the Saudi pipeline are under fire at the same time.', w: [['oil',[[49.68,25.94],[45,24.6],[41,24.2],[38.1,24.05]],0.5,'East–West pipeline']], s: ['Burning','Under fire'] },
    ],
  ],
  georgia: [
    [
      { f: 'Russian troops that are already stationed there, police and flags', u: ['truck'], e: 'South Ossetia lives from money and goods from Russia. Everything passes one tunnel.', w: [['supply',[[44.2,43],[44.12,42.6],[43.98,42.26]],0,'Russian supplies']], s: ['Annexed','Open'] },
      { f: 'Patrol ships and landing ships from the Black Sea Fleet', u: ['warship'], x: [['hold','boat',[[41.35,42.66]],'red',90]], e: 'The planned port in Anaklia would compete with Russian ports. A naval base next door ends the plan.', s: ['Base','Annexed'] },
      { f: 'Customs officers, no soldiers', x: [['hold','truck',[[44.62,42.55],[44.64,42.47],[44.66,42.39]],'other',90]], e: 'Russia buys most Georgian wine and mineral water.', w: [['goods',[[44.8,41.75],[44.65,42.4],[44.66,42.8]],0.62,'Wine and fruit to Russia']], s: ['Closed','Protests'] },
    ],
    [
      { f: 'Armour from the base in Tskhinvali, helicopters', u: ['tank'], x: [['blast','',[[44.11,42]],'red',3]], e: 'Road, railway and pipelines share a valley a few kilometres wide.', w: [['goods',[[45,41.75],[44.1,41.99],[43.3,42.05]],0.5,'Highway and railway'],['oil',[[45,41.6],[44.2,41.75],[43.2,41.7]],0.5,'Baku–Tbilisi–Ceyhan']], o: [['GEO','red',[[43.98,42.18,8],[44.03,42.08,8],[44.1,41.99,8]]]], s: ['Captured','Starting point'] },
      { f: 'Warships off the coast, a column from Abkhazia', u: ['warship','tank'], x: [['turn','tanker',[[40.3,41.75],[41.45,42.1]]]], e: 'Fuel, grain and medicine for the whole country arrive here.', w: [['goods',[[39.6,42.3],[40.7,42.2],[41.62,42.15]],0.6,'Imports'],['oil',[[43,41.9],[42.2,41.8],[41.65,41.66]],0.7,'Oil to the Black Sea']], o: [['GEO','red',[[41.68,42.42,9],[41.67,42.28,10],[41.68,42.16,9]]]], s: ['Captured','Closed','Captured'] },
      { f: 'The small Georgian army and volunteers against armoured columns', u: ['tank'], x: [['hold','gun',[[44.72,41.78]],'blue',220],['blast','',[[44.62,41.93]],'red',4]], e: 'A third of the people and half of the economy are in one city.', o: [['GEO','red',[[44.45,42.02,10],[44.58,41.94,9]]]], s: ['Holds','Fighting'] },
    ],
    [
      { f: 'A Russian column of several thousand soldiers', u: ['tank'], x: [['hold','tank',[[43.95,40.72]],'red',90]], e: 'Armenia gets most of its gas from Russia through Georgia.', w: [['gas',[[44.65,42.7],[44.7,41.9],[44.5,40.9]],0.4,'Russian gas to Armenia']], o: [['GEO','red',[[44.45,41.55,14],[44.15,41.35,15],[43.75,41.25,14]]]], s: ['Reached','Passed'] },
      { f: 'Troops at pumping stations and bridges', x: [['go','tank',[[44.4,42.1],[44.75,41.55]],'red'],['hold','truck',[[43.4,41.6]],'red',0]], e: 'About 1.2 million barrels of oil a day could flow here, and all Azerbaijani gas for Europe.', w: [['oil',[[49.5,40.3],[46.5,41.1],[44.8,41.6],[43,41.6],[41.3,40]],0.52,'Oil to Ceyhan'],['gas',[[49.4,40.2],[46.3,41.3],[44.6,41.75],[42.9,41.5],[41.2,39.8]],0.55,'Southern Gas Corridor']], o: [['GEO','red',[[44.8,41.65,16],[44.3,41.6,18],[43.5,41.6,20],[43,41.62,16]]]], s: ['Without a route','Captured','Captured'] },
      { f: 'A Turkish army corps, fighters and drones', u: ['tank'], x: [['go','drone',[[42,40.6],[43.9,41.4]],'blue']], e: 'Without the pipelines Turkey loses a part of its gas in winter.', w: [['gas',[[44.4,41.6],[43,41.5],[41.5,40]],0.35,'Azerbaijani gas']], s: ['Attacks','Promised help'] },
    ],
  ],
  cuba: [
    [
      { f: 'F-35 fighters and cruise missiles from ships', u: ['missile'], x: [['go','jet',[[-80.9,24.2],[-82.25,23.2]],'blue'],['blast','',[[-82.33,23.13]],'blue',4]], e: 'The power grid already fails for hours every day. One more hit on a power station darkens the capital.', s: ['Under fire'] },
      { f: 'Cuban border troops, a US garrison behind minefields', u: ['truck'], x: [['hold','warship',[[-75.15,19.75]],'blue',180]], e: 'The base makes its own water and power and gets everything else by ship.', w: [['supply',[[-73.8,20.4],[-74.6,19.8],[-75.13,19.88]],0,'US supply ships']], s: ['On alert','Troops move'] },
      { f: 'Families in boats, the US Coast Guard', u: ['people'], x: [['hold','boat',[[-81.9,24.05],[-81,24.15]],'blue',0]], e: 'Money that families send from Florida is one of the last sources of dollars.', s: ['Receives boats','People leave'] },
    ],
    [
      { f: 'Destroyers and coast guard around three ports', r: ['warship',10], x: [['turn','tanker',[[-74.6,23.8],[-79.6,23.4]]]], e: 'Without foreign oil the lights go out within weeks. Food rations depend on imports as well.', w: [['oil',[[-71.5,24.6],[-76.6,23],[-81.4,23.3]],0.45,'Oil'],['goods',[[-76,18.6],[-79,19.8],[-80.5,21.9]],0.55,'Food']], s: ['Closed','Closed','Closed'] },
      { f: 'One Russian tanker with a frigate, several US destroyers', u: ['tanker','warship'], e: 'A single large tanker keeps the island running for one to two weeks.', w: [['oil',[[-60,29],[-68,26.4],[-74.3,24.1]],0.95,'Russian oil']], s: ['Stand-off'] },
    ],
    [
      { f: 'Marines and airborne troops', u: ['landing'], x: [['go','jet',[[-81.4,24.4],[-82.38,23.02]],'blue'],['blast','',[[-82.4,23.02]],'blue',6]], e: 'Two million people need water, food and electricity from the first day, now from the United States.', w: [['supply',[[-80.4,25.6],[-81.4,24.3],[-82.3,23.2]],0,'US supplies']], o: [['CUB','blue',[[-82.4,23.05,10],[-82.35,22.95,16],[-82.6,22.95,18],[-82,23.05,18]]]], s: ['Captured','Captured'] },
      { f: 'Militia with light weapons, US columns on the only motorway', x: [['go','tank',[[-82.2,23],[-80.2,22.45]],'blue'],['hold','people',[[-79.7,22.2],[-76.7,20.3]],'red',0]], e: 'One motorway and one railway connect the island. Both are easy to cut.', w: [['supply',[[-82.3,23],[-81,22.6],[-79.97,22.41]],0.7,'US supply road']], o: [['CUB','blue',[[-82.3,22.95,28],[-81.6,22.8,32],[-80.9,22.6,30]]]], s: ['Holds','Holds'] },
      { f: 'Arguments instead of soldiers', s: ['Occupied','Threatened','Threatened'] },
    ],
  ],
  korea: [
    [
      { f: 'Coastal artillery and rocket launchers', u: ['missile'], x: [['hold','gun',[[125.42,37.93],[125.28,37.9]],'red',50],['blast','',[[125.7,37.66]],'red',2]], e: 'Fishing boats stay in port. Shares and the won fall within minutes.', s: ['Under fire','Fires'] },
      { f: 'Reservists, shelters and long queues on the roads south', x: [['go','people',[[127,37.52],[127.05,37.25]],'other'],['hold','tank',[[126.85,37.75],[127.05,37.78]],'blue',270]], e: 'Samsung and SK Hynix make most of the world’s memory chips within an hour’s drive.', w: [['goods',[[127.05,37.2],[126.8,37.4],[126.45,37.46]],0,'Chips by air']], s: ['On alert','Crowded'] },
      { f: 'About 28,500 US soldiers', x: [['hold','jet',[[127.2,37.02],[126.75,35.98]],'blue',300],['hold','tank',[[127.15,36.88]],'blue',0]], e: 'The ammunition here was partly sent to Ukraine and to the Gulf.', s: ['On alert','On alert'] },
    ],
    [
      { f: 'Thousands of guns and rockets in tunnels, special forces', u: ['tank','tank'], x: [['go','missile',[[126.6,38.1],[126.95,37.6]],'red'],['blast','',[[126.98,37.56]],'red',8]], e: 'Half of the economy lies within range. Factories stop because nobody can reach them.', o: [['KOR','red',[[126.78,37.85,8],[126.95,38,9],[127.2,38.05,9]]]], s: ['Under fire','Starting point'], c: [0] },
      { f: 'South Korean ballistic missiles, US stealth aircraft', u: ['missile'], x: [['go','bomber',[[128.4,37.6],[125.95,39.7]],'blue'],['blast','',[[125.75,39.8]],'blue',12]], e: 'The North depends on oil from one Chinese pipeline.', w: [['oil',[[124.3,40.3],[124.9,39.9],[125.6,39.2]],0.5,'Oil from China']], s: ['Under fire','Destroyed'] },
      { f: 'Chinese divisions in Manchuria, Russian deliveries by rail', u: ['tank'], x: [['go','truck',[[131.6,43.3],[130.2,42]],'red']], e: 'Food, oil and spare parts for the North cross two bridges.', w: [['supply',[[122.6,41.2],[124.36,40.13],[125.4,39.4]],0,'Chinese supplies'],['supply',[[131.8,43.2],[130.65,42.42],[129.8,41.8]],0,'Russian supplies']], o: [['PRK','red',[[124.5,40.1,14],[124.9,39.95,18]]]], s: ['Crossing','Open'] },
      { f: 'Cargo ships, marines from Japan, escorts', u: ['tanker'], x: [['go','jet',[[130.4,33.6],[128.9,35.6]],'blue'],['hold','warship',[[129.6,34.75]],'blue',200]], e: 'More than nine tenths of South Korea’s energy is imported by sea.', w: [['supply',[[130.9,33.3],[130,34.2],[129.1,35.05]],0,'Reinforcements'],['oil',[[127,32.2],[128.2,33.8],[129,35]],0,'Oil and gas']], s: ['Holds','Loads'] },
    ],
  ],
  kashmir: [
    [
      { f: 'Fighters with stand-off weapons, artillery on both sides', u: ['missile'], x: [['hold','gun',[[74.3,33.9],[73.8,34.05]],'blue',200],['blast','',[[73.5,34.35]],'blue',7]], e: 'Tourism in the valley ends overnight.', s: ['Under fire','On alert'] },
      { f: 'Swarms of cheap drones, Indian air defence', u: ['drone'], x: [['hold','truck',[[75,32.6]],'blue',200],['go','drone',[[74.6,32],[75.6,32.25]],'red']], e: 'Airports in northern India close. Airlines fly around Pakistan and pay for it.', s: ['Under fire','Under fire'] },
      { f: 'Engineers at the sluices, no soldiers', e: 'About four fifths of Pakistan’s fields are watered by rivers that come from the Indian side.', w: [['water',[[76,33.2],[75.33,33.16],[74.4,32.6],[73.4,32]],0.3,'The Chenab']], s: ['Gates closed'] },
    ],
    [
      { f: 'Indian armoured divisions, Pakistani tanks behind canals', u: ['tank'], x: [['hold','tank',[[74.25,31.45],[74.28,31.68]],'red',0],['blast','',[[74.5,31.6]],'blue',5]], e: 'Lahore lies on the main road and railway between north and south.', w: [['supply',[[73.1,33.5],[73.9,32.4],[74.34,31.56],[73.4,30.8]],0.62,'Main road and railway']], o: [['PAK','blue',[[74.55,31.6,7],[74.47,31.6,7],[74.5,31.42,8]]]], s: ['Threatened','Captured'] },
      { f: 'An Indian carrier group and submarines', u: ['carrier'], x: [['turn','tanker',[[64.6,23],[66.7,24.5]]],['go','sub',[[68.4,21.8],[66.6,23.9]],'blue']], e: 'Most of Pakistan’s trade and nearly all its oil go through two harbours next to each other.', w: [['oil',[[62,23.4],[64.8,24],[66.9,24.75]],0.7,'Oil from the Gulf']], s: ['Closed','Watched'] },
      { f: 'Short-range nuclear missiles on trucks', x: [['hold','truck',[[73.3,32.7],[73,32.3]],'red',0],['hold','missile',[[73.6,32.1]],'red',315]], s: ['Alarm','In range'], c: [0] },
      { f: 'Chinese mountain brigades, Indian troops at 4,000 metres', u: ['truck'], x: [['hold','tank',[[78,34.4]],'blue',0]], e: 'India supplies its soldiers here over passes that are closed by snow for months.', w: [['supply',[[75.6,34.2],[77.58,34.15],[78.1,34.6]],0,'Indian mountain road']], s: ['Tension','Supply base'] },
    ],
  ],
  global: [
    [
      { f: 'Hundreds of thousands of soldiers along 1,200 km, drones every night', u: ['tank'], x: [['go','drone',[[36.8,51.8],[30.9,50.5]],'red'],['blast','',[[37.5,48.3]],'red',45]], e: 'Refineries and power stations are hit almost every night on both sides.', w: [['supply',[[22.6,50],[26.5,50.4],[30.5,50.45],[35,49]],0,'Western weapons']], s: ['Under fire','Occupied'] },
      { f: 'Two carrier groups, air defence batteries, mine hunters', u: ['carrier'], x: [['hold','warship',[[41.2,15.2]],'blue',120],['go','drone',[[43.8,14.8],[41.5,15.1]],'red']], e: 'Two of the three great straits of world trade are closed or dangerous.', w: [['oil',[[50.5,27],[56.4,26.5],[61,23]],0.6,'Gulf oil'],['goods',[[50,12.6],[43.4,12.6],[38,21]],0.4,'Europe–Asia shipping']], s: ['Closed','Closed'] },
      { f: 'Diplomats and five vetoes', s: ['Blocked'] },
    ],
    [
      { f: 'The Chinese navy and coast guard', u: ['warship'], r: ['warship',9], e: 'With Taiwan the third strait closes. Half of all container ships pass it.', w: [['goods',[[119,21.5],[119.6,24],[122.6,28.6]],0.5,'Container ships']], s: ['Encircled'] },
      { f: 'Russian divisions on exercise', u: ['tank'], x: [['hold','tank',[[26,57.7],[24.6,56.7]],'blue',0]], e: 'Europe pays more for energy, for weapons and for loans at the same time.', s: ['On alert','Troops gather'] },
      { f: 'The US Pacific Fleet', u: ['carrier'], e: 'Shipyards are full and missiles are produced in hundreds, not thousands.', w: [['supply',[[-122,33],[-157.9,21.3],[-190,17]],0,'Two weeks to Taiwan']], s: ['Sails','Command'] },
    ],
    [
      { f: 'Ballistic missiles from the Chinese mainland', u: ['missile'], x: [['hold','jet',[[128.2,26.7]],'blue',90]], e: 'Trade between China, Japan and the United States ends in one day.', w: [['goods',[[122,30],[130,30.5],[139,34]],0.4,'China–Japan trade']], s: ['Under fire'] },
      { f: 'Armour from Belarus, allied brigades on the other side', u: ['tank'], x: [['hold','tank',[[22.6,54]],'blue',0],['blast','',[[23.2,54.3]],'red',14]], e: 'NATO has to supply two fronts from the same depots.', w: [['supply',[[20.8,52.4],[22.93,54.1],[23.9,54.9]],0.5,'Road to the Baltic states']], o: [['POL','red',[[23.3,54.1,14],[23,54.22,14]]],['LTU','red',[[23.6,54.1,14],[23.2,54.35,14]]]], s: ['Fighting'] },
      { f: 'Convoys with escorts, Russian submarines', u: ['tanker'], x: [['go','sub',[[-12,64],[-28,53]],'red'],['hold','warship',[[-34,47.5]],'blue',0]], e: 'Every ship with tanks for Europe is one less for the Pacific.', w: [['supply',[[-75,37],[-45,45],[-10,49.5]],0,'Convoys to Europe']], s: ['Loads','Watches'] },
      { f: 'Ports, factories and oil instead of soldiers', x: [['go','tanker',[[72,17],[54,23]],'other']], e: 'They sell oil, grain and steel to both sides and set the price.', w: [['oil',[[52,26],[65,18],[76,10]],0,'Oil to India'],['goods',[[-46,-24],[-10,-20],[30,-30]],0,'Brazilian grain']], s: ['Neutral','Neutral','Neutral','Neutral'] },
    ],
  ],
};
into(FORCES, 'forces');
