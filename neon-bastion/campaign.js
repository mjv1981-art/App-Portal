'use strict';

const ranks = [
  {name:'Lieutenant', hull:24, salvage:375, health:1.42, growth:.23, speed:1.02, interval:.92, income:.86, recharge:19, detail:'24 integrity · more salvage'},
  {name:'Commander', hull:18, salvage:345, health:1.87, growth:.29, speed:1.15, interval:.81, income:.57, recharge:10, detail:'18 integrity · scarce salvage'},
  {name:'General', hull:12, salvage:315, health:2.27, growth:.32, speed:1.20, interval:.75, income:.55, recharge:8, detail:'12 integrity · faster, tougher waves'}
];

const sectors = [
  {
    name:'Helix Yard', detail:'Long switchbacks reward overlapping fields of fire.', accent:'#62e8d7', tint:'#143c34',
    path:[[-28,272],[148,272],[148,105],[388,105],[388,402],[640,402],[640,176],[856,176],[856,440],[1044,440],[1044,315],[1111,315]],
    pads:[[67,191],[232,191],[282,49],[316,296],[465,174],[474,334],[554,473],[569,244],[705,320],[753,111],[786,243],[930,304],[958,513],[1131,426]]
  },
  {
    name:'Ashline Junction', detail:'An exposed straight favors long-range fire and rocket splash.', accent:'#ffaf71', tint:'#87371e',
    path:[[-28,420],[173,420],[173,150],[494,150],[494,350],[860,350],[860,135],[1111,135]],
    pads:[[87,346],[92,220],[255,226],[324,82],[423,236],[576,225],[618,424],[723,275],[783,424],[941,255],[1014,65],[1082,226]],
    waves:[
      ['Road scouts',[['bike',10,.43],['tank',2,.52],['drone',9,.39]]],
      ['Salvage run',[['drone',24,.31]]],
      ['Iron convoy',[['tank',9,.74],['bike',12,.38]]],
      ['Dust rush',[['bike',28,.26],['tank',8,.65]]],
      ['Foundry column',[['tank',17,.49],['drone',15,.38]]],
      ['Overrun',[['bike',20,.24],['drone',15,.28],['tank',14,.53]]],
      ['Ashline siege',[['tank',10,.56],['bike',20,.26],['tank',14,.63],['boss',1,.9],['bike',9,.38]]]
    ]
  },
  {
    name:'Signal Citadel', detail:'Fast packs and two Dreadnoughts test the final approach.', accent:'#c5a6ff', tint:'#442d79',
    path:[[-28,114],[221,114],[221,428],[443,428],[443,225],[712,225],[712,461],[953,461],[953,275],[1111,275]],
    pads:[[117,183],[301,190],[145,295],[291,352],[373,511],[372,289],[525,150],[591,307],[638,407],[788,284],[800,527],[876,386],[1019,373],[1078,189]],
    waves:[
      ['Signal scouts',[['drone',10,.38],['tank',3,.57],['bike',12,.35]]],
      ['Interceptors',[['bike',25,.29],['drone',9,.37]]],
      ['Breach armor',[['tank',12,.57],['bike',13,.31]]],
      ['Relay overrun',[['bike',24,.24],['drone',25,.27]]],
      ['Dreadnought escort',[['tank',9,.51],['boss',1,1],['bike',20,.30]]],
      ['Shock column',[['tank',18,.44],['drone',22,.32]]],
      ['Citadel siege',[['bike',19,.26],['tank',13,.47],['boss',1,1],['tank',12,.54]]],
      ['Twin Dreadnoughts',[['tank',9,.51],['bike',18,.28],['tank',12,.46],['boss',2,2.2]]]
    ]
  }
];

const rankDefault = 1;
const recordKey = 'neon-bastion-campaign-v1';
function readCampaign() {
  try { return JSON.parse(localStorage.getItem(recordKey)) || {}; }
  catch { return {}; }
}
let records=readCampaign();
let sectorIndex=0, rankIndex=rankDefault;
function unlocked(index) {
  return index===0 || ranks.some((_,rank)=>records[index-1]?.[rank]===true);
}
function recordVictory() {
  records={...records,[sectorIndex]:{...records[sectorIndex],[rankIndex]:true}};
  try { localStorage.setItem(recordKey,JSON.stringify(records)); }
  catch { /* Keep progress for the current tab when storage is blocked. */ }
}
