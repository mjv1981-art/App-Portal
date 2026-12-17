'use strict';

const $ = id => document.getElementById(id);
const canvas = $('field');
let ctx = canvas.getContext('2d');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const W = 1200, H = 620;
const STEP = 1/60;
let accumulator=0;
let sector, rank, path, segments, pathLength, placements, waves, reactor, roadLayer;
function setupSector() {
  sector=sectors[sectorIndex]; rank=ranks[rankIndex];
  path=sector.path; placements=sector.pads; waves=sector.waves||helixWaves;
  reactor=path.at(-1);
  pathLength=0;
  segments=path.slice(1).map(([x,y],i)=>{
    const [a,b]=path[i], length=Math.hypot(x-a,y-b);
    const segment={x:a,y:b,dx:(x-a)/length,dy:(y-b)/length,length,start:pathLength};
    pathLength+=length;
    return segment;
  });
  roadLayer=null;
}

const towers = [
  {name:'Vulcan', short:'Vulcan', asset:'gun', color:'#74ffdd', cost:90, range:165, rate:.19, damage:12, help:'Rapid-fire machine gun. Best against light drones.'},
  {name:'Rocket Pod', short:'Rocket', asset:'rocket', color:'#ffb865', cost:125, range:193, rate:1.14, damage:65, help:'Explosive rockets deal splash damage to clustered targets.'},
  {name:'Cryo Emitter', short:'Cryo', asset:'cryo', color:'#83d6ff', cost:100, range:147, rate:1.35, damage:13, help:'Freezes light enemies briefly and slows Dreadnoughts.'},
  {name:'Prism Laser', short:'Laser', asset:'laser', color:'#ff9be7', cost:145, range:206, rate:.57, damage:50, help:'Pierces armor and does extra damage to Dreadnoughts.'}
];
const powers = [
  {name:'Orbital Strike', short:'Orbital', asset:'orbital', color:'#ff9863', radius:150, cooldown:36, help:'A satellite lance annihilates enemies inside the blast.'},
  {name:'Thunderstorm', short:'Storm', asset:'storm', color:'#bba9ff', radius:174, cooldown:42, help:'Five lightning volleys batter and stun enemies in the storm.'},
  {name:'Singularity', short:'Rift', asset:'rift', color:'#78ffe2', radius:160, cooldown:48, help:'A gravity well pulls enemies back, then collapses.'}
];
const enemies = {
  drone:{hp:71,speed:94,armor:.06,bounty:12,asset:'drone',size:40,leak:1},
  bike:{hp:57,speed:154,armor:0,bounty:14,asset:'bike',size:39,leak:1},
  tank:{hp:213,speed:72,armor:.47,bounty:22,asset:'tank',size:53,leak:2},
  boss:{hp:1225,speed:55,armor:.4,bounty:100,asset:'boss',size:78,leak:5}
};
const helixWaves = [
  ['Armored scouts', [['drone',8,.46],['tank',2,.56],['bike',8,.39]]],
  ['Blitz bikes', [['bike',12,.48],['drone',5,.45]]],
  ['Armored vanguard', [['tank',5,1.07],['drone',13,.49]]],
  ['Swarm surge', [['bike',16,.32],['drone',17,.36]]],
  ['Siege column', [['tank',12,.72],['bike',11,.40]]],
  ['Mixed assault', [['drone',16,.32],['tank',10,.59],['bike',16,.31]]],
  ['Heavy convoy', [['tank',17,.58],['bike',21,.29],['drone',12,.31]]],
  ['Dreadnought', [['tank',8,.55],['bike',19,.27],['tank',13,.57],['boss',1,1]]]
];

const art = {};
for (const name of ['terrain','title','base',...towers.map(t=>t.asset),...Object.keys(enemies),...powers.map(p=>p.asset)]) {
  const image = new Image();
  image.src = 'assets/' + name + (['terrain','title'].includes(name)?'.jpg':'.png');
  art[name] = image;
}
const prefs = {sound: true, shake: !motionPreference.matches};
let audio, noise;
function audioOn() {
  if (!prefs.sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  if (!audio) {
    audio = new Audio();
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  }
  if (audio.state==='suspended') void audio.resume().catch(()=>{});
}
function tone(from,to,duration,volume,type='sine',delay=0) {
  if (!audio || !prefs.sound || audio.state!=='running') return;
  const start=audio.currentTime+delay, end=start+duration;
  const osc=audio.createOscillator(), gain=audio.createGain();
  osc.type=type; osc.frequency.setValueAtTime(from,start); osc.frequency.exponentialRampToValueAtTime(to,end);
  gain.gain.setValueAtTime(.001,start);
  gain.gain.exponentialRampToValueAtTime(volume,start+Math.min(.03,duration/4));
  gain.gain.exponentialRampToValueAtTime(.001,end);
  osc.connect(gain).connect(audio.destination); osc.start(start); osc.stop(end);
}
function rumble(freq,volume,delay=0,duration=.6) {
  if (!audio || !prefs.sound || audio.state!=='running') return;
  const burst=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
  const now=audio.currentTime+delay;
  burst.buffer=noise; filter.type='lowpass'; filter.frequency.value=freq;
  gain.gain.setValueAtTime(volume,now); gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  burst.connect(filter).connect(gain).connect(audio.destination); burst.start(now); burst.stop(now+duration);
}

let mission, stage='title', paused=false, selected=null, hover=null, inspecting=-1;
let notice='', noticeTime=0, trauma=0, elapsed=0, then=0, portrait=false;
let field={width:0,height:0,scale:1,x:0,y:0,dpr:1};
const tip = (message,duration=2.5) => {notice=message;noticeTime=duration;};
function fresh() {
  setupSector();
  mission={credit:rank.salvage,hull:rank.hull,wave:0,active:false,speed:1,time:0,queue:[],units:[],
    pads:placements.map(([x,y])=>({x,y,tower:null})), cooling:[0,0,0], fx:[], particles:[],
    casts:[],scars:[],kills:0,finale:0,salutes:0,finalBlastUntil:0};
  battlePhysics.reset();
  accumulator=0;
  paused=false; trauma=0; selected=null; hover=null; inspecting=-1;
}
fresh();

const buildButtons=towers.map((tower,i)=>{
  const button=document.createElement('button');
  button.className='action'; button.style.setProperty('--accent',tower.color);
  button.setAttribute('aria-label',`${tower.name}, ${tower.cost} salvage`);
  button.title=tower.help;
  button.innerHTML=`<img alt="" src="assets/${tower.asset}.png"><span><strong>${tower.short}</strong><small>◆ ${tower.cost}</small></span><kbd>${i+1}</kbd>`;
  button.onclick=()=>choose('tower',i);
  $('build').append(button);
  return button;
});
const powerButtons=powers.map((power,i)=>{
  const button=document.createElement('button');
  button.className='action'; button.style.setProperty('--accent',power.color);
  button.setAttribute('aria-label',power.name);
  button.title=power.help;
  button.innerHTML=`<img alt="" src="assets/${power.asset}.png"><span><strong>${power.short}</strong><small></small></span><kbd>${'QWE'[i]}</kbd>`;
  button.onclick=()=>choose('power',i);
  $('command').append(button);
  return button;
});
const padButtons=Array.from({length:Math.max(...sectors.map(s=>s.pads.length))},(_,i)=>{
  const button=document.createElement('button');
  button.className='pad'; button.innerHTML='<span></span>';
  button.onclick=()=>selectPad(i);
  button.onpointerenter=()=>{hover={x:mission.pads[i].x,y:mission.pads[i].y,pad:i};};
  button.onpointerleave=()=>{if(hover?.pad===i) hover=null;};
  button.onfocus=()=>{hover={x:mission.pads[i].x,y:mission.pads[i].y,pad:i};};
  button.onblur=()=>{if(hover?.pad===i) hover=null;};
  $('pads').append(button);
  return button;
});

function interactable() {return stage==='play' && !paused && !portrait && !$('sale').open;}
function choose(kind,index) {
  if (!interactable()) return;
  audioOn();
  if (kind==='tower' && mission.credit<towers[index].cost) return;
  if (kind==='power' && (!mission.active || mission.cooling[index]>mission.time)) return;
  inspecting=-1;
  const repeat=selected?.kind===kind && selected.index===index;
  selected=repeat?null:{kind,index};
  const data=kind==='power'?powers[index]:towers[index];
  tip(repeat?'':`${data.name} · ${kind==='power'?'Select a target on the field':'Choose an open pad'}`,5);
  tone(550,750,.1,.025,'triangle');
  updateUI();
}
function selectPad(i) {
  if (!interactable()) return;
  const pad=mission.pads[i];
  if (selected?.kind==='power') {cast(selected.index,pad.x,pad.y);return;}
  if (pad.tower) {
    selected=null; inspecting=inspecting===i?-1:i; updateUI();return;
  }
  if (!selected) {
    inspecting=-1; tip('Choose a tower from the build bar, then select a pad.');updateUI();return;
  }
  const index=selected.index, data=towers[index];
  if (mission.credit<data.cost) {tip('Insufficient salvage');return;}
  mission.credit-=data.cost;
  pad.tower={index,level:1,spent:data.cost,ready:0,angle:0,barrelFlash:[0,0]};
  ring(pad.x,pad.y,data.color,32,.5,3);
  tone(210,580,.21,.055,'triangle');
  if(mission.credit<data.cost) selected=null;
  tip(`${data.name} online`,1.3);updateUI();
}
const upgradeCost = tower => Math.round(towers[tower.index].cost * (tower.level===1?.8:1.25) / 5)*5;
let pendingSale=null;
function inspectedTower() { return mission.pads[inspecting]?.tower; }
function updateInspection() {
  const tower=inspectedTower();
  if(!tower) return;
  const data=towers[tower.index], cost=upgradeCost(tower), max=tower.level===3;
  setText('towerName',`${data.name} · Mk ${['','I','II','III'][tower.level]}`);
  const firingMode=tower.index<2
    ? ['','Single barrel','Twin fire',tower.index===1?'Four-rocket salvo':'Three-shot burst'][tower.level]
    : '';
  setText('towerHelp',firingMode?firingMode+'. '+data.help:data.help);
  setText('upgrade',max?'Max level':`Upgrade ◆ ${cost}`);
  setText('sell',`Sell +◆ ${Math.floor(tower.spent*.65)}`);
  $('upgrade').disabled=max||mission.credit<cost;
}
function setText(id,text) {
  const element=$(id);
  if(element.textContent!==text) element.textContent=text;
}
$('upgrade').onclick=()=>{
  const tower=inspectedTower();
  if(!interactable()||!tower||tower.level===3) return;
  const cost=upgradeCost(tower);
  if(mission.credit<cost) return;
  mission.credit-=cost; tower.spent+=cost; tower.level++;
  const {x,y}=mission.pads[inspecting];
  ring(x,y,towers[tower.index].color,52,.55,4);
  tone(220,830,.24,.07,'triangle');
  updateUI();
  if($('upgrade').disabled) padButtons[inspecting].focus();
};
$('sell').onclick=()=>{
  const tower=inspectedTower();
  if(!interactable()||!tower) return;
  const sale={tower,index:inspecting};
  pendingSale=sale;
  $('saleConfirm').disabled=true;
  setTimeout(()=>{
    if(pendingSale===sale) $('saleConfirm').disabled=false;
  },350);
  setText('saleTitle',`Sell ${towers[tower.index].name}?`);
  setText('saleValue',`Recover ◆ ${Math.floor(tower.spent*.65)} salvage.`);
  $('sale').showModal();
};
$('saleCancel').onclick=()=>$('sale').close();
$('saleConfirm').onclick=()=>{
  if(!$('sale').open||!pendingSale||portrait||$('saleConfirm').disabled) return;
  const {tower,index}=pendingSale;
  if(mission.pads[index]?.tower===tower) {
    mission.credit+=Math.floor(tower.spent*.65);
    mission.pads[index].tower=null; inspecting=-1;
  }
  $('sale').close(); updateUI(); padButtons[index].focus();
};
$('sale').onclose=()=>{pendingSale=null;updateUI();};

const rankInsignia=[
  '<path d="m5 14 7-6 7 6v3l-7-6-7 6z"/>',
  '<path d="m5 11 7-6 7 6v3l-7-6-7 6zm0 6 7-6 7 6v3l-7-6-7 6z"/>',
  '<path d="m12 4 2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z"/>'
];
const campaignScenes=['helix-yard','ashline-junction','signal-citadel'];
const rankButtons=ranks.map(({name},index)=>{
  const button=document.createElement('button');
  button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${rankInsignia[index]}</svg>${name}`;
  button.onclick=()=>{rankIndex=index;updateCampaign();};
  $('rankPicker').append(button);
  return button;
});
const sectorButtons=sectors.map(({name,accent,detail},index)=>{
  const button=document.createElement('button');
  button.style.setProperty('--sector',accent);
  button.title=detail;
  button.innerHTML=`<img src="assets/campaign-${campaignScenes[index]}.webp" alt="" width="512" height="480">
    <span class="sector-caption"><strong>${name}</strong><small>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z"/></svg>
      <span></span></small></span>`;
  button.onclick=()=>{sectorIndex=index;updateCampaign();};
  $('sectorPicker').append(button);
  return button;
});
function updateCampaign() {
  rankButtons.forEach((button,i)=>button.setAttribute('aria-pressed',i===rankIndex));
  sectorButtons.forEach((button,i)=>{
    button.disabled=!unlocked(i);
    button.setAttribute('aria-pressed',i===sectorIndex);
    button.querySelector('small span').textContent=button.disabled?'Locked':records[i]?.[rankIndex]?'Cleared':(sectors[i].waves||helixWaves).length+' waves';
  });
  setText('rankDetail',ranks[rankIndex].detail+' · '+sectors[sectorIndex].detail);
  setText('launchLabel','Deploy to '+sectors[sectorIndex].name);
}
function openCampaign() {
  paused=false; updateCampaign(); setStage('campaign'); sectorButtons[sectorIndex].focus();
}
function closeCampaign() {
  setStage('title');
  $('deploy').focus();
}
function setStage(next) {
  stage=next; updateUI();
}
function deploy() {
  audioOn(); fresh(); layoutPads(); setStage('play'); $('advance').focus();
  tip(`${sector.name} · ${rank.name} · Build on the lit pads`,6);
}
function launch() {
  if (!interactable() || mission.active || mission.wave>=waves.length) return;
  audioOn();
  mission.wave++; mission.active=true; inspecting=-1;
  const [name, groups]=waves[mission.wave-1];
  let time=mission.time+.2;
  for(const [kind,count,interval] of groups) for(let i=0;i<count;i++) {
    mission.queue.push({kind,time}); time+=interval*rank.interval;
  }
  tip(mission.wave===waves.length
    ? `FINAL WAVE · ${name.toUpperCase()} · Dreadnought breach costs 12 integrity`
    : `WAVE ${mission.wave} · ${name.toUpperCase()}`,3.6);
  tone(155,72,.48,.12,'triangle');
  updateUI();
}
function updateUI() {
  const playing=stage==='play';
  $('title').hidden=stage!=='title'||paused;
  $('campaign').hidden=stage!=='campaign'||paused;
  $('hud').hidden=$('dock').hidden=stage==='title'||stage==='campaign';
  $('pads').hidden=!playing;
  $('rotate').hidden=!portrait;
  $('modal').hidden=!paused && stage!=='win' && stage!=='loss';
  $('settings').hidden=!paused;
  $('restart').hidden=stage!=='play'||!paused;
  $('backToCampaign').hidden=stage==='title'||stage==='campaign';
  $('continue').textContent=paused?(stage==='title'?'Back':'Resume'):stage==='win'&&sectors[sectorIndex+1]?'Next mission':stage==='win'?'Campaign':'Retry mission';
  $('modalLabel').textContent=paused?'FIELD SETTINGS':stage==='win'?'MISSION COMPLETE':'MISSION FAILED';
  $('modalTitle').textContent=paused?(stage==='title'?'Settings':'Paused'):stage==='win'?'Reactor secured':'Reactor lost';
  $('modalInfo').textContent=paused?'':`${mission.kills} hostiles destroyed · Wave ${mission.wave} of ${waves.length}`;
  $('sound').textContent=prefs.sound?'Audio on':'Audio off';
  $('motion').textContent=prefs.shake?'Shake on':'Shake off';
  $('speed').textContent=mission.speed+'×';
  $('speed').disabled=stage==='finale';
  $('integrity').textContent=`${mission.hull} / ${rank.hull}`;
  $('health').style.width=(mission.hull/rank.hull*100)+'%';
  $('credits').textContent='◆ '+mission.credit;
  $('wave').textContent=`${mission.wave} / ${waves.length}`;
  $('phase').textContent=stage==='finale'?'Reactor secured':mission.active?`${mission.queue.length+mission.units.length} hostiles`:mission.wave<waves.length?waves[mission.wave][0]:'Complete';
  $('advance').disabled=mission.active||!playing;
  $('advance').firstChild.textContent=mission.active?'In combat ':'Launch wave ';
  $('notice').textContent=interactable()&&noticeTime>0?notice:'';
  $('victory-banner').hidden=stage!=='finale'||paused||portrait||mission.salutes===0;
  $('dock').hidden ||= stage==='finale';
  buildButtons.forEach((button,i)=>{
    button.disabled=mission.credit<towers[i].cost;
    button.setAttribute('aria-pressed',selected?.kind==='tower'&&selected.index===i);
  });
  powerButtons.forEach((button,i)=>{
    const remain=Math.ceil(mission.cooling[i]-mission.time);
    button.disabled=!mission.active||remain>0;
    button.querySelector('small').textContent=remain>0?remain+'s':mission.active?'READY':'IN WAVE';
    button.setAttribute('aria-pressed',selected?.kind==='power'&&selected.index===i);
  });
  padButtons.forEach((button,i)=>{
    button.hidden=!mission.pads[i];
    if(button.hidden) return;
    const tower=mission.pads[i].tower;
    button.setAttribute('aria-label',tower?`${towers[tower.index].name}, level ${tower.level}, pad ${i+1}`:`Open build pad ${i+1}`);
    button.setAttribute('aria-pressed',inspecting===i);
    button.classList.toggle('occupied', Boolean(tower));

    button.firstChild.textContent=tower?'ⅠⅡⅢ'[tower.level-1]:'+';
  });
  $('inspect').hidden=inspecting<0||!playing||paused||portrait;
  if(!$('inspect').hidden) {
    updateInspection();
    const {x,y}=mission.pads[inspecting];
    $('inspect').style.left=Math.max(6,Math.min(field.width-236,field.x+x*field.scale-115))+'px';
    const below=field.y+y*field.scale+25, height=$('inspect').offsetHeight;
    $('inspect').style.top=Math.max(62,below+height>field.height-76?field.y+y*field.scale-height-25:below)+'px';
  }
}
function size() {
  const width=canvas.clientWidth,height=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);
  if(width===field.width&&height===field.height&&dpr===field.dpr) return;
  portrait=width<height && matchMedia('(pointer: coarse)').matches;
  const barTop=width<870?58:64, barBottom=height<480?61:79;
  const scale=Math.min((width-18)/W,(height-barTop-barBottom)/H);
  field={width,height,dpr,scale,x:(width-W*scale)/2,y:barTop+(height-barTop-barBottom-H*scale)/2};
  canvas.width=width*dpr; canvas.height=height*dpr;
  if(portrait&&$('sale').open) $('sale').close();
  layoutPads();
  updateUI();
}
function layoutPads() {
  const {scale}=field;
  placements.forEach(([x,y],i)=>{
    padButtons[i].style.left=(field.x+x*scale)+'px';
    padButtons[i].style.top=(field.y+y*scale)+'px';
  });
}

$('deploy').onclick=openCampaign;
$('launchSector').onclick=deploy;
$('campaignBack').onclick=closeCampaign;
$('backToCampaign').onclick=openCampaign;
$('advance').onclick=launch;
$('speed').onclick=()=>{mission.speed=mission.speed===1?2:1;updateUI();};
$('pause').onclick=$('titleSettings').onclick=()=>{paused=true;updateUI();$('continue').focus();};
$('continue').onclick=()=>{
  if(paused){paused=false;updateUI();return;}
  if(stage==='win') {
    if(sectors[sectorIndex+1]) sectorIndex++;
    openCampaign();
  } else deploy();
};
$('restart').onclick=deploy;
$('sound').onclick=()=>{prefs.sound=!prefs.sound;globalThis.bastionAudio?.setMuted(!prefs.sound);if(prefs.sound) audioOn();updateUI();};
$('motion').onclick=()=>{prefs.shake=!prefs.shake;updateUI();};
$('full').onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else {
      if (!$('game').requestFullscreen) throw Error('Unavailable');
      await $('game').requestFullscreen();
      await screen.orientation?.lock?.('landscape').catch(()=>{});
    }
  } catch {
    $('full').textContent='Fullscreen unavailable';
  }
};
document.addEventListener('fullscreenchange',()=>{$('full').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';});
document.addEventListener('keydown',event=>{
  if($('sale').open) {
    if(event.repeat&&(event.key==='Enter'||event.key===' ')) event.preventDefault();
    return;
  }
  if(event.repeat) {
    if(event.key==='Enter'||event.key===' ') event.preventDefault();
    return;
  }
  const key=event.key.toLowerCase();
  if (key==='escape') {
    if(stage==='campaign'&&!paused) {closeCampaign();return;}
    if (selected||inspecting>=0) {selected=null;inspecting=-1;tip('');}
    else if(stage==='play'||stage==='finale'||paused) paused=!paused;
    updateUI();return;
  }
  if(!interactable()) return;
  if(/^[1-4]$/.test(key)) choose('tower',Number(key)-1);
  if(['q','w','e'].includes(key)) choose('power','qwe'.indexOf(key));
  if (key==='enter' && !mission.active && !event.target.closest?.('button,summary')) {
    event.preventDefault(); launch();
  }
});
function fieldPoint(event) {
  const rect=canvas.getBoundingClientRect();
  return {x:(event.clientX-rect.left-field.x)/field.scale,
    y:(event.clientY-rect.top-field.y)/field.scale};
}
canvas.addEventListener('pointermove',event=>{hover=fieldPoint(event);});
canvas.addEventListener('pointerleave',()=>{hover=null;});
canvas.addEventListener('click',event=>{
  if(!interactable()) return;
  if(selected?.kind==='power') {
    const {x,y}=fieldPoint(event);
    if(x>=0&&x<=W&&y>=0&&y<=H) cast(selected.index,x,y);
  } else if(inspecting>=0) {inspecting=-1;updateUI();}
});

function locate(distance) {
  const s=segments.find(s=>distance<s.start+s.length) || segments.at(-1);
  const along=distance-s.start, corner=20;
  const next=segments[segments.indexOf(s)+1];
  const previous=segments[segments.indexOf(s)-1];
  if(next&&along>s.length-corner) return bend(s,next,(along-s.length+corner)/(2*corner),corner);
  if(previous&&along<corner) return bend(previous,s,(along+corner)/(2*corner),corner);
  return {x:s.x+s.dx*along,y:s.y+s.dy*along,angle:Math.atan2(s.dy,s.dx)};
}
function bend(before,after,t,radius) {
  const a=(1-t)**2*radius, b=t*t*radius;
  return {x:after.x-before.dx*a+after.dx*b,y:after.y-before.dy*a+after.dy*b,
    angle:Math.atan2(before.dy*(1-t)+after.dy*t,before.dx*(1-t)+after.dx*t)};
}
function near(x,y,unit,radius) {return (unit.x-x)**2+(unit.y-y)**2<=radius**2;}
function effect(kind,x,y,color,radius,duration,extras={}) {
  mission.fx.push({kind,x,y,color,radius,duration,age:0,...extras});
}
function ring(x,y,color,radius,duration=1,width=4) {effect('ring',x,y,color,radius,duration,{width});}
function particles(x,y,color,count,force=110) {
  for(let i=0;i<count;i++){
    const angle=Math.random()*Math.PI*2, speed=force*(.25+.75*Math.random());
    const duration=.25+Math.random()*.55;
    mission.particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
      size:1+Math.random()*3,color,age:0,duration});
  }
}
function hurt(unit,damage,pierce=false) {
  if(unit.hp<=0) return;
  unit.hp-=damage*(pierce?1:1-unit.spec.armor);
  unit.hit=.16;
  if(unit.hp<=0) {
    mission.kills++;mission.credit+=Math.round(unit.spec.bounty*rank.income);
    if(unit.kind==='boss'&&mission.wave===waves.length) {
      destroyDreadnought(unit);
      return;
    }
    const heavy=unit.kind==='boss'||unit.kind==='tank';
    battlePhysics.burst(unit.x,unit.y,unit.kind==='boss'?26:heavy?9:4,heavy?225:150,'#ff9c73');
    explosion(unit.x,unit.y,'#ffa168',heavy?49:29,heavy?.66:.42);
    particles(unit.x,unit.y,'#ff9c73',unit.kind==='boss'?34:9);
    ring(unit.x,unit.y,'#ff9a75',unit.kind==='boss'?80:32,.34,3);
  }
}
function scorch(x,y,radius) {
  mission.scars.push({x,y,radius,seed:Math.random()*7});
  if(mission.scars.length>24) mission.scars.shift();
}
function movementSpeed(unit) {
  const frozen=unit.freeze>mission.time, slowed=unit.slow>mission.time;
  if(unit.kind==='boss') {
    const speed=unit.spec.speed*(slowed || frozen ? .72 : 1);
    return Math.max(unit.spec.speed*.62,speed+unit.kick);
  }
  return unit.spec.speed*(frozen?0:slowed?.46:1)+unit.kick;
}
function barrelPoint(x,y,angle,barrel,level,reach) {
  const spread=barrel*(10+(level-1)*.9);
  return [x+Math.sin(angle)*reach+Math.cos(angle)*spread,
    y-Math.cos(angle)*reach+Math.sin(angle)*spread];
}
function aimTower(pad,target) {
  pad.tower.angle=Math.atan2(target.y-pad.y,target.x-pad.x)+Math.PI/2;
}
function fireBarrel(pad,target,barrel,damage,level) {
  const {tower,x,y}=pad, spec=towers[tower.index];
  const rocket=tower.index===1;
  const [mx,my]=barrelPoint(x,y,tower.angle,barrel,level,28+(level-1)*2);
  tower.barrelFlash[barrel<0?0:1]=rocket?.22:.105;
  effect('muzzle',mx,my,spec.color,rocket?35:24,rocket?.18:.09);
  if(rocket) {
    const duration=.16+Math.hypot(target.x-mx,target.y-my)/520;
    const arrival=locate(Math.max(0,Math.min(pathLength,target.distance+movementSpeed(target)*duration)));
    const spread=level===1?0:barrel*(level===2?10:16);
    const trajectory=target.angle;
    effect('missile',mx,my,spec.color,0,duration,{
      tx:arrival.x-Math.sin(trajectory)*spread,ty:arrival.y+Math.cos(trajectory)*spread,
      lift:21+duration*65+(barrel>0?7:0),damage
    });
  } else {
    effect('tracer',mx,my,spec.color,0,.09,{tx:target.x,ty:target.y});
    if(target.kind!=='boss') target.kick-=level===1?20:9;
    hurt(target,damage);
  }
}
function volley(pad,target,barrels,damage,level) {
  aimTower(pad,target);
  if(prefs.sound) {
    const rocket=pad.tower.index===1;
    if(!rocket&&level===3) pad.tower.lastVulcanShot=mission.time;
    else {
      const pan=pad.x/W-.5+(rocket||barrels.length===2?0:barrels[0]*.08);
      globalThis.bastionAudio?.play(rocket?'rocket':level===2?'shot-twin':'shot',pan);
    }
  }
  for(const barrel of barrels) fireBarrel(pad,target,barrel,damage,level);
}
function fire(pad,target) {
  const {tower,x,y}=pad, spec=towers[tower.index], level=tower.level;
  const strength=1+(level-1)*.62;
  tower.ready=mission.time+spec.rate/(1+(level-1)*.10);
  if(tower.index<2) {
    const rocket=tower.index===1;
    const shots=level<3?level:rocket?4:3;
    const interval=rocket?.13:.07;
    const damage=spec.damage*strength/shots;
    const first=tower.nextBarrel||-1;
    tower.nextBarrel=-first;
    if(level===2) volley(pad,target,[-1,1],damage,level);
    else {
      volley(pad,target,[first],damage,level);
      if(level===3) {
        tower.ready=mission.time+(rocket?1.1:.29);
        tower.burst={left:shots-1,barrel:-first,damage,interval,next:mission.time+interval};
      }
    }
    return;
  }
  aimTower(pad,target);
  tower.recoil=.105;
  if(prefs.sound) globalThis.bastionAudio?.play(tower.index===2?'freeze':'laser', x/W-.5);
  if(tower.index===2) {
    const range=spec.range+(level-1)*14;
    ring(x,y,spec.color,range,.5,5);
    for(const unit of mission.units) if(near(x,y,unit,range)){
      applyChill(unit,.30+level*.13,1.48);
      hurt(unit,spec.damage*strength,true);
      effect('frost',unit.x,unit.y,spec.color,unit.spec.size*.67,.64);
    }
  } else {
    const [mx,my]=barrelPoint(x,y,tower.angle,0,level,25);
    effect('muzzle',mx,my,spec.color,36,.13);
    effect('beam',mx,my,spec.color,0,.23,{tx:target.x,ty:target.y});
    particles(target.x,target.y,spec.color,3,95);
    const damage=spec.damage*strength*(target.kind==='boss'?1.32:1);
    hurt(target,damage,true);
  }
}
function applyChill(unit,freeze,slow) {
  if(unit.kind!=='boss') unit.freeze=Math.max(unit.freeze,mission.time+freeze);
  unit.slow=Math.max(unit.slow,mission.time+slow);
}
function cast(index,x,y) {
  if (!mission.active || mission.cooling[index]>mission.time) return;
  if(prefs.sound) globalThis.bastionAudio?.play(['orbital','storm','rift'][index], x/W-.5);
  const spec=powers[index];
  mission.cooling[index]=mission.time+spec.cooldown;
  mission.casts.push({index,x,y,next:mission.time+(index===0?.70:.32),left:index===1?5:index===2?7:1});
  effect(['orbital','storm','rift'][index],x,y,spec.color,spec.radius,[1.85,3.45,3.95][index]);
  trauma=Math.max(trauma,.46); selected=null;tip(spec.name.toUpperCase()+' INBOUND',1.75);
  updateUI();
}
function hitPower(cast) {
  const {x,y,index}=cast, spec=powers[index], last=cast.left===1;
  const victims=mission.units.filter(unit=>unit.hp>0&&near(x,y,unit,spec.radius));
  if(index===0) {
    trauma=1;
    effect('column',x,y,spec.color,spec.radius,.66);
    ring(x,y,'#ffedaa',spec.radius*1.45,.95,12); ring(x,y,'#ff7d47',spec.radius*1.65,.76,7);
    particles(x,y,spec.color,65,320);
    for(const unit of victims) hurt(unit,520,true);
    explosion(x,y,spec.color,spec.radius*.80,1.12);
    scorch(x,y,spec.radius*.8);
    battlePhysics.impulse(x,y,spec.radius*1.55,510);
    if(prefs.sound) globalThis.bastionAudio?.play('orbital-impact',x/W-.5);
  } else if(index===1) {
    trauma=Math.max(trauma,last?.88:.67);
    const strikes=victims.length?victims.slice(0,5):[
      {x:x-30+Math.random()*70,y:y-44+Math.random()*83},{x:x+Math.random()*60,y:y+Math.random()*50}];
    for(const unit of strikes){
      effect('bolt',unit.x,unit.y,spec.color,0,.27,{seed:Math.random()*50});
      battlePhysics.impulse(unit.x,unit.y,90,230);
      particles(unit.x,unit.y,spec.color,8,185);
    }
    ring(x,y,spec.color,spec.radius,.55,5);
    for(const unit of victims){hurt(unit,104,true);applyChill(unit,.33,.45);}
    if(prefs.sound) globalThis.bastionAudio?.play('storm-strike',x/W-.5);
  } else {
    trauma=Math.max(trauma,last?1:.42);
    for(const unit of victims){
      const step=locate(Math.max(0,unit.distance-35));
      if(Math.hypot(step.x-x,step.y-y)<Math.hypot(unit.x-x,unit.y-y)) unit.kick-=last?330:255;
      unit.slow=Math.max(unit.slow,mission.time+.7);
      hurt(unit,last?370:42,true);
    }
    ring(x,y,spec.color,spec.radius,last?.85:.47,last?12:3);
    battlePhysics.impulse(x,y,spec.radius*1.15,last?490:-540);
    if(last){
      effect('rift-collapse',x,y,spec.color,spec.radius,.92);
      explosion(x,y,spec.color,spec.radius*.78,.9);
      particles(x,y,spec.color,62,280);
    }
    if(prefs.sound) globalThis.bastionAudio?.play(last?'rift-collapse':'rift-pulse',x/W-.5);
  }
}
function simulate(dt) {
  mission.time+=dt;
  while(mission.queue.length&&mission.queue[0].time<=mission.time) {
    const {kind}=mission.queue.shift(), spec={...enemies[kind],speed:enemies[kind].speed*rank.speed}, hp=spec.hp*rank.health*(1+rank.growth*(mission.wave-1));
    mission.units.push({kind,spec,hp,max:hp,distance:0,previousDistance:0,kick:0,freeze:0,slow:0,hit:0,...locate(0)});
  }
  for(const unit of mission.units) if(unit.hp>0) {
    unit.previousDistance=unit.distance;
    unit.distance=Math.max(0,unit.distance+movementSpeed(unit)*dt);
    unit.kick*=Math.exp(-dt*8);
    unit.hit=Math.max(0,unit.hit-dt);
    if(unit.distance>=pathLength) {
      const leak=unit.kind==='boss'&&mission.wave===waves.length?12:unit.spec.leak;
      unit.hp=0; mission.hull=Math.max(0,mission.hull-leak);
      trauma=Math.max(trauma,.47); ring(...reactor,'#ff797b',96,.58,5);
      rumble(530,.16,0,.42); continue;
    }
    Object.assign(unit,locate(unit.distance));
  }
  for(const pad of mission.pads) if(pad.tower){
    const t=pad.tower;
    t.recoil=Math.max(0,(t.recoil||0)-dt);
    t.barrelFlash=t.barrelFlash.map(time=>Math.max(0,time-dt));
    const burst=t.burst;
    if(burst?burst.next>mission.time:t.ready>mission.time) continue;
    let target=null;
    const range=towers[t.index].range+(t.level-1)*14;
    for(const unit of mission.units) if(unit.hp>0 && near(pad.x,pad.y,unit,range) &&
      (!target||target.distance<unit.distance)) target=unit;
    if(burst) {
      if(target) volley(pad,target,[burst.barrel],burst.damage,3);
      burst.left--;
      burst.barrel*=-1;
      burst.next+=burst.interval;
      if(!burst.left) t.burst=null;
    } else if(target) fire(pad,target);
  }
  for(const power of mission.casts) if(power.left>0&&power.next<=mission.time) {
    hitPower(power);
    power.left--; power.next+=power.index===1?.53:.47;
  }
  mission.casts=mission.casts.filter(power=>power.left>0);
  advanceEffects(dt);
  mission.units=mission.units.filter(unit=>unit.hp>0);
  if(mission.hull===0) {setStage('loss');$('continue').focus();return;}
  if(mission.active&&!mission.queue.length&&!mission.units.length) {
    mission.active=false;
    if(selected?.kind==='power') selected=null;
    if(mission.wave===waves.length) {
      mission.finale=-Math.max(0,mission.finalBlastUntil-mission.time);
      selected=null; inspecting=-1;
      setStage('finale'); $('pause').focus();
      return;
    }
    const reward=Math.round((36+mission.wave*8)*rank.income);
    mission.credit+=reward;
    mission.cooling=mission.cooling.map(time=>Math.max(0,time-rank.recharge));
    tip(`WAVE CLEAR · +◆ ${reward}`,4.3);
    tone(350,690,.2,.065,'triangle');
  }
}

function advanceEffects(dt) {
  for(const fx of mission.fx) {
    const before=fx.age;
    fx.age+=dt;
    if(fx.kind==='dreadnought-breach'&&before<.36&&fx.age>=.36) {
      const {x,y}=fx;
      ring(x,y,'#ffd387',190,.78,8);
      battlePhysics.impulse(x,y,205,360);
      particles(x,y,'#ff9f5e',25,290);
    }
    if(fx.kind==='missile'&&fx.age>=fx.duration) {
      ring(fx.tx,fx.ty,fx.color,77,.34,4);
      explosion(fx.tx,fx.ty,fx.color,62,.53);
      scorch(fx.tx,fx.ty,38);
      particles(fx.tx,fx.ty,fx.color,19,185);
      for(const unit of mission.units) if(near(fx.tx,fx.ty,unit,75)) {
        const resistance=unit.spec.size/40;
        const heading=Math.cos(unit.angle)*(unit.x-fx.tx)+Math.sin(unit.angle)*(unit.y-fx.ty);
        unit.kick+=Math.sign(heading)*75/resistance;
        hurt(unit,fx.damage);
      }
      battlePhysics.impulse(fx.tx,fx.ty,103,260);
    }
  }
  mission.fx=mission.fx.filter(fx=>fx.age<fx.duration);
  for(const p of mission.particles) {
    p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
    p.vx*=Math.exp(-dt*2);p.vy*=Math.exp(-dt*2);
  }
  battlePhysics.tick(dt);
  mission.particles=mission.particles.filter(p=>p.age<p.duration);
}

function destroyDreadnought({x,y,angle}) {
  mission.finalBlastUntil=mission.time+1.8;
  if(prefs.sound) globalThis.bastionAudio?.play('boss-death');
  trauma=1;
  tip('DREADNOUGHT DESTROYED',2.1);
  effect('dreadnought-breach',x,y,'#ffad58',155,1.8,{angle});
  explosion(x,y,'#ff8a36',130,1.5);
  ring(x,y,'#fff0b8',210,.96,13);
  ring(x,y,'#ff8248',245,1.45,7);
  scorch(x,y,126);
  battlePhysics.burst(x,y,45,540,'#ffc566');
  battlePhysics.impulse(x,y,245,290);
  particles(x,y,'#ffe199',65,520);
}

function advanceFinale(dt) {
  elapsed+=dt;
  trauma=Math.max(0,trauma-dt*1.44);
  mission.finale+=dt;
  advanceEffects(dt);
  const saluteTimes=[0,.52,1.1,1.65,2.24];
  if(mission.finale>=saluteTimes[mission.salutes]) {
    if(mission.salutes===0&&prefs.sound) globalThis.bastionAudio?.play('victory');
    const [x,y]=reactor, i=mission.salutes++;
    const px=Math.max(74,Math.min(W-74,x-240+i*65));
    const py=Math.max(115,Math.min(H-118,y+[-72,76,-147,143,0][i]));
    const color=['#8afce6','#f9d37d','#8fceff','#f9d37d','#8afce6'][i];
    effect('salute',px,py,color,102,1.65,{seed:i*1.7});
  }
  if(mission.finale>=4.65) {
    recordVictory();setStage('win');$('continue').focus();
  }
}

function drawImage(name,x,y,width,height,angle=0) {
  const img=art[name];
  if(img?.complete&&img.naturalWidth){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.drawImage(img,-width/2,-height/2,width,height);ctx.restore();
    return true;
  }
  return false;
}
function circle(x,y,r,color,fill=false,width=1) {
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  if(fill){ctx.fillStyle=color;ctx.fill();}
  else {ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
}
function line(x,y,tx,ty,color,width) {
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function poly(points,color,width) {
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke();
}
function label(message,x,y,color,size=13,alignment='center') {
  ctx.font=`bold ${size}px ui-monospace, monospace`;ctx.textAlign=alignment;
  ctx.lineWidth=4;ctx.strokeStyle='#09171d';ctx.strokeText(message,x,y);
  ctx.fillStyle=color;ctx.fillText(message,x,y);
}
function terrain() {
  const {width,height}=field;
  const menu=stage==='title'||stage==='campaign';
  const img=menu?art.title:art.terrain;
  ctx.fillStyle='#112632';ctx.fillRect(-20,-20,width+40,height+40);
  if(img.complete&&img.naturalWidth) {
    if(menu){
      const scale=Math.max(width/img.width,height/img.height);
      ctx.drawImage(img,width-img.width*scale,(height-img.height*scale)/2,img.width*scale,img.height*scale);
    } else {
      ctx.save();
      if(sectorIndex===1) ctx.transform(-1,0,0,1,width,0);
      if(sectorIndex===2) ctx.transform(-1,0,0,-1,width,height);
      ctx.drawImage(img,-17,-16,width+34,height+32);
      ctx.restore();
      ctx.globalAlpha=.35;
      ctx.fillStyle=sector.tint;ctx.fillRect(-20,-20,width+40,height+40);
      ctx.globalAlpha=1;
    }
  }
  const gradient=ctx.createRadialGradient(width*.5,height*.44,height*.13,width*.5,height*.48,width*.65);
  gradient.addColorStop(0,'#0a1b2100'); gradient.addColorStop(1,'#020a1167');
  ctx.fillStyle=gradient;ctx.fillRect(-20,-20,width+40,height+40);
}
function battleMap() {
  if(!roadLayer) {
    roadLayer=document.createElement('canvas');
    roadLayer.width=W*2;roadLayer.height=H*2;
    const main=ctx;
    ctx=roadLayer.getContext('2d');
    ctx.scale(2,2);
    paintRoad();
    ctx=main;
  }
  ctx.drawImage(roadLayer,0,0,W,H);
  drawScars();reactorLights();
}
function paintRoad() {
  ctx.lineCap='round';
  ctx.save();ctx.translate(5,8);poly(path,'#01060ab8',74);ctx.restore();
  poly(path,'#091318',67);poly(path,'#4a5960',61);poly(path,'#141f27',58);
  poly(path,'#728186',48);poly(path,'#222d35',45);
  poly(path,'#34424c',38);poly(path,'#2a363f',32);
  ctx.setLineDash([6,14]);poly(path,'#9bbdc287',1.5);ctx.setLineDash([]);
  for(let d=28;d<pathLength-22;d+=25) {
    const {x,y,angle}=locate(d);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    line(0,-23,0,23,'#101a22',1.3);
    const light=Math.round(d/25)%5===0;
    for(const side of [-1,1]) {
      ctx.fillStyle=light?'#ddad67':'#758790';
      ctx.fillRect(-4,side*26-1,8,2);
      if(light) glow(0,side*26,15,'#ffac62',.48);
    }
    if(light) poly([[-4,-6],[3,0],[-4,6]],'#b4d2bf',1.7);
    ctx.restore();
  }
  for (const [x,y] of placements) {
    const closest=segments.map(seg=>{
      const t=Math.max(0,Math.min(seg.length,(x-seg.x)*seg.dx+(y-seg.y)*seg.dy));
      return [seg.x+t*seg.dx,seg.y+t*seg.dy];
    }).sort(([ax,ay],[bx,by])=>Math.hypot(x-ax,y-ay)-Math.hypot(x-bx,y-by))[0];
    const dx=closest[0]-x,dy=closest[1]-y,distance=Math.hypot(dx,dy);
    const end=[x+dx*(1-31/distance),y+dy*(1-31/distance)];
    const cable=[[x,y],[x+dx*.42,y+dy*.68],end];
    poly(cable,'#010a12',9);poly(cable,'#526874',4);
    poly(cable,'#1e3541',2);
    circle(...end,3,'#97e1db',true);
  }
  ctx.save();ctx.translate(26,path[0][1]);
  ctx.fillStyle='#18232c';ctx.fillRect(-26,-34,49,68);
  for(let i=0;i<5;i++) {
    line(-23+i*10,-29,-15+i*10,-34,'#d49854',4);
    line(-23+i*10,29,-15+i*10,34,'#d49854',4);
  }
  ctx.restore();
  label('HOSTILE ENTRY',57,path[0][1]+49,'#ffc2ac',12);
}
function drawScars() {
  for(const {x,y,radius,seed} of mission.scars) {
    const shadow=ctx.createRadialGradient(x,y,2,x,y,radius);
    shadow.addColorStop(0,'#050609af');shadow.addColorStop(.34,'#0f0e16a9');
    shadow.addColorStop(.74,'#2d1f1b60');shadow.addColorStop(1,'#28180300');
    circle(x,y,radius,shadow,true);
    for(let i=0;i<8;i++){
      const angle=i*2.399+seed, dx=Math.cos(angle), dy=Math.sin(angle), length=radius*(.4+(i%4)*.13);
      poly([[x+dx*length*.19,y+dy*length*.19],[x+dx*length*.55+dy*3,y+dy*length*.55-dx*3],
        [x+dx*length,y+dy*length]],'#110a10ac',1.6);
    }
  }
}
function reactorLights() {
  const clock=motionPreference.matches?0:elapsed;
  const [x,y]=reactor;
  const entryY=path[0][1];
  glow(x,y,125,sector.accent,.68+Math.sin(clock*2.8)*.13);
  circle(x+5,y+8,65,'#040b10b8',true);
  circle(x,y,65,'#192e39',true);
  circle(x,y,62,'#487681',false,3);
  for(let i=0;i<4;i++) {
    const t=i*Math.PI/2+clock*.21;
    arc(x,y,69,t,t+.66,sector.accent,2.4);
  }
  drawImage('base',x,y,139,139);
  glow(x,y,31,'#63ffdf',.52);
  label('REACTOR',x,y+(sectorIndex===1?-75:75),'#b5ffeb',14);
  glow(24,entryY,43,'#ff845d',.66+Math.sin(clock*4)*.12);
  circle(24,entryY,13,'#ef905c',false,2);
}
function drawBarrelTier(x,y,tower,spec) {
  if(tower.level===1) return;
  const width=tower.level===2?32:35;
  for(const side of [-1,1]){
    const [px,py]=barrelPoint(x,y,tower.angle,side,tower.level,-7);
    ctx.save();ctx.translate(px,py);ctx.rotate(tower.angle);
    ctx.fillStyle='#263441';ctx.fillRect(side*13-5,-13,10,26);
    line(side*13,-11,side*13,11,spec.color,2);
    ctx.restore();
  }
  if(tower.level===3) {
    const [px,py]=barrelPoint(x,y,tower.angle,0,tower.level,-18);
    glow(px,py,width,spec.color,.58);
    arc(x,y,width,tower.angle+.34,tower.angle+Math.PI-.34,spec.color,2.5);
  }
}
function drawBarrelPorts(x,y,tower,spec) {
  for(const barrel of [-1,1]){
    const time=tower.barrelFlash[barrel<0?0:1];
    const [px,py]=barrelPoint(x,y,tower.angle,barrel,tower.level,28+(tower.level-1)*2);
    if(time>0){
      glow(px,py,19,spec.color,Math.min(1,time*11));
      circle(px,py,3.5,'#fff7cb',true);
    } else if(tower.level>1) circle(px,py,tower.level===3?3:2,spec.color+'a6',true);
  }
}
function drawPads() {
  for(const [i,pad] of mission.pads.entries()) {
    const {x,y,tower}=pad;
    const highlighted=hover?.pad===i||inspecting===i;
    const spec=tower?towers[tower.index]:selected?.kind==='tower'?towers[selected.index]:null;
    if(highlighted&&spec&&selected?.kind!=='power') {
      const range=spec.range+(tower?tower.level-1:0)*14;
      circle(x,y,range,spec.color+'17',true);
      ctx.setLineDash([5,6]);circle(x,y,range,spec.color+'a8',false,1.7);ctx.setLineDash([]);
    }
    circle(x+3,y+7,29,'#010810ae',true);
    circle(x,y,29,'#152630',true);
    circle(x,y,25,'#0c1822',true);
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2+.14;
      arc(x,y,30,a,a+.42,'#9eafb4',3);
    }
    if(tower) glow(x,y,47,spec.color,.32);
    circle(x,y,28,tower?spec.color:highlighted?'#c8fff2':'#73bead',false,tower?2.4:1.7);
    circle(x,y,22,'#3a6170',false,1.4);
    if(tower) {
      const size=58+(tower.level-1)*5;
      const recoil=(tower.recoil||0)*32;
      if(tower.index<2) drawBarrelTier(x,y,tower,spec);
      if (!drawImage(spec.asset,x-Math.sin(tower.angle)*recoil,y+Math.cos(tower.angle)*recoil,size,size,tower.angle)){
        circle(x,y,18,spec.color,true);line(x,y,x+Math.sin(tower.angle)*26,y-Math.cos(tower.angle)*26,'#eafdf8',7);
      }
      if(tower.index<2) drawBarrelPorts(x,y,tower,spec);
    }
  }
}
function drawUnits() {
  for(const unit of mission.units) {
    const {spec}=unit;
    const {x,y,angle}=locate(unit.previousDistance+(unit.distance-unit.previousDistance)*accumulator/STEP);
    ctx.save();
    ctx.globalAlpha=.66;circle(x+3,y+6,spec.size*.37,'#030709',true);
    const burn=unit.kind==='bike'?'#ff9760':unit.kind==='boss'?'#ff5a54':'#ff7350';
    const tail=spec.size*.33;
    if(unit.freeze<=mission.time) {
      const bx=x-Math.cos(angle)*tail,by=y-Math.sin(angle)*tail;
      glow(bx,by,spec.size*.69,burn,.66);
      if(unit.kind==='bike') line(bx,by,bx-Math.cos(angle)*23,by-Math.sin(angle)*23,'#f693595b',3);
    }
    ctx.globalAlpha=1;
    if(unit.slow>mission.time||unit.freeze>mission.time){
      circle(x,y,spec.size*.47,'#83e6ff45',true);
      circle(x,y,spec.size*.43,'#9ae8ff',false,1.7);
    }
    if(!drawImage(spec.asset,x,y,spec.size,spec.size,angle+Math.PI/2)) circle(x,y,spec.size*.3,'#ef8b66',true);
    if(unit.hit>0) glow(x,y,spec.size*.68,'#fff0bd',unit.hit*3.3);
    const hpWidth=spec.size*.68;
    ctx.fillStyle='#07161c';ctx.fillRect(x-hpWidth/2-1,y-spec.size*.58-1,hpWidth+2,6);
    ctx.fillStyle=unit.kind==='boss'?'#ffae79':'#ff7e7f';
    ctx.fillRect(x-hpWidth/2,y-spec.size*.58,hpWidth*unit.hp/unit.max,4);
    ctx.restore();
  }
}
function drawFx() {
  for(const fx of mission.fx) {
    const {x,y,tx,ty,kind,color,radius,age,duration}=fx;
    const p=age/duration;
    ctx.save();ctx.globalAlpha=1-p;
    if(kind==='ring') {
      circle(x,y,radius*(.12+.88*(1-(1-p)**2)),color,false,fx.width*(1-.6*p));
    } else if(kind==='dreadnought-breach') {
      const calm=motionPreference.matches;
      const core=radius*(.52+.62*p);
      glow(x,y,core*1.7,color,calm?.35:1);
      if(p<.45) {
        ctx.globalAlpha=1-p*2;
        drawImage('boss',x,y,80,80,fx.angle+Math.PI/2);
      }
      for(let i=0;i<15;i++) {
        const a=i*2.399, d=core*(.27+.73*(i%5)/5);
        const bx=x+Math.cos(a)*d, by=y+Math.sin(a)*d;
        const plume=ctx.createRadialGradient(bx,by,1,bx,by,38+44*p);
        plume.addColorStop(0,p<.34?(calm?'#dc883db0':'#ffda82de'):'#8b492fc0');
        plume.addColorStop(.46,'#86412a8a');plume.addColorStop(1,'#25273500');
        circle(bx,by,38+44*p,plume,true);
      }
    } else if(kind==='salute') {
      const reach=radius*(1-(1-p)**2);
      glow(x,y,radius,color,.46);
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12+fx.seed;
        const r=reach*(.62+.38*(i%4)/3), tail=r*.72, fall=p*p*34;
        line(x+Math.cos(a)*tail,y+Math.sin(a)*tail+fall*.5,x+Math.cos(a)*r,y+Math.sin(a)*r+fall,color,2.5);
      }
      circle(x,y,reach*.44,color,false,1.2);
    } else if(kind==='missile') {
      drawMissile(fx,p);
    } else if(kind==='blast') {
      drawBlast(fx);
    } else if(kind==='muzzle') {
      glow(x,y,radius,color,.7);
      circle(x,y,Math.max(1,7*(1-p)),'#ffe6c9',true);
    } else if(kind==='frost') {
      glow(x,y,radius*1.5,color,.50);
      for(let n=0;n<5;n++){
        const a=n*Math.PI*.4, r=radius*(.35+.42*p);
        poly([[x+Math.cos(a)*r,y+Math.sin(a)*r],[x+Math.cos(a+.21)*r*1.4,y+Math.sin(a+.21)*r*1.4],
          [x+Math.cos(a+.42)*r,y+Math.sin(a+.42)*r]],'#abecff',1.8);
      }
    } else if(kind==='tracer'||kind==='beam') {
      if(kind==='beam') {
        line(x,y,tx,ty,color+'35',24);
        line(x,y,tx,ty,color+'9b',10);
        glow(tx,ty,45,color,.84);
      }
      const start=kind==='beam'?0:p*.83;
      const end=kind==='beam'?1:Math.min(1,start+.38);
      const ax=x+(tx-x)*start,ay=y+(ty-y)*start;
      line(ax,ay,x+(tx-x)*end,y+(ty-y)*end,'#fff1fa',kind==='beam'?3:2);
    } else if(typeof drawSuperweapon==='function') {
      drawSuperweapon(fx);
    }
    ctx.restore();
  }
  for(const p of mission.particles) {
    ctx.globalAlpha=1-p.age/p.duration;
    line(p.x,p.y,p.x-p.vx*.027,p.y-p.vy*.027,p.color,p.size);
  }
  ctx.globalAlpha=1;
}
function render() {
  const {dpr,scale,x,y,width,height}=field;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const n=elapsed*54, shake=prefs.shake&&!motionPreference.matches?trauma**2:0;
  ctx.save();ctx.translate(Math.sin(n*1.77)*17*shake,Math.sin(n*2.31)*13*shake);
  terrain();
  if(stage!=='title'&&stage!=='campaign') {
    ctx.translate(x,y);ctx.scale(scale,scale);
    battleMap();battlePhysics.draw(accumulator/STEP);drawPads();drawUnits();drawFx();
    if(selected?.kind==='power'&&hover&&interactable()&&hover.x>=0&&hover.x<=W&&hover.y>=0&&hover.y<=H) {
      const spell=powers[selected.index];
      circle(hover.x,hover.y,spell.radius,spell.color+'27',true);
      ctx.setLineDash([5,7]);circle(hover.x,hover.y,spell.radius,spell.color,false,2);ctx.setLineDash([]);
      line(hover.x-13,hover.y,hover.x+13,hover.y,spell.color,3);
      line(hover.x,hover.y-13,hover.x,hover.y+13,spell.color,3);
    }
  }
  ctx.restore();
}
function mixVulcans() {
  let count=0, pan=0;
  if(prefs.sound&&interactable()&&mission.active) {
    for(const {tower,x} of mission.pads) {
      if(tower?.lastVulcanShot>mission.time-.20) {
        count++;
        pan+=x/W-.5;
      }
    }
  }
  globalThis.bastionAudio?.setVulcan(count>0, count?pan/count:0);
}
let uiTime=0;
function frame(now) {
  size();
  const dt=Math.min((now-(then||now))/1000,.05);
  then=now;
  if(stage==='finale'&&!paused&&!portrait) {
    advanceFinale(dt);
  } else if(interactable()){
    elapsed+=dt;
    trauma=Math.max(0,trauma-dt*1.44);
    noticeTime=Math.max(0,noticeTime-dt);
    if(mission.active||mission.fx.length||mission.particles.length||battlePhysics.hasDebris()){
      accumulator=Math.min(accumulator+dt*mission.speed,STEP*7);
      while(accumulator+1e-8>=STEP&&interactable()){
        accumulator=Math.max(0,accumulator-STEP);
        simulate(STEP);
      }
    } else accumulator=0;
  }
  mixVulcans();
  if(now>uiTime){updateUI();uiTime=now+120;}
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
