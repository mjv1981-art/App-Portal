'use strict';

(() => {
  const { makeTrails, position, drawGround, drawTower, drawLine, ellipse, polygon } = battlefield;
  const enemyTypes = {
    skitter: { health: 38, speed: 85, bounty: 8, damage: 1 },
    rushling: { health: 23, speed: 103, bounty: 6, damage: 1 },
    brambleguard: { health: 91, speed: 57, bounty: 12, damage: 1 },
    wardbearer: { health: 79, speed: 54, bounty: 14, damage: 1, boltMultiplier: .35 },
    cragback: { health: 202, speed: 49, bounty: 20, damage: 2 }
  };
  const towerTypes = {
    ballista: { name: 'Ballista', cost: 55, range: 166, interval: .93, damage: 32, damageStep: 19, upgrade: 'Upgrades add bolt damage and firing range.' },
    frost: { name: 'Frost Tower', cost: 60, range: 140, interval: 1.03, damage: 10, damageStep: 7, upgrade: 'Upgrades add damage, firing range and chill.' },
    lightning: { name: 'Lightning Tower', cost: 70, range: 142, interval: 1.11, damage: 18, damageStep: 10, upgrade: 'Upgrades add damage and firing range. Lightning jumps to up to two nearby enemies.' }
  };
  const chainRange = 65;
  const chainStrengths = [1, .78, .62];
  const animatedHealthBar = { cragback: -68, brambleguard: -59, wardbearer: -72, skitter: -45, rushling: -32 };
  const fallbackHealthBar = { cragback: -38, brambleguard: -33, wardbearer: -45, skitter: -23, rushling: -20 };
  const upgradeCosts = [45, 70];
  const supportCooldown = 8;
  const supportTypes = {
    dragon: { cost: 2, duration: 4.48, starts: .35, stops: 3.9, interval: .20, range: 104, damage: 19, shakeDistance: 4, shakeDuration: .16 },
    firestorm: { cost: 1, duration: 3.2, starts: .28, stops: 2.96, interval: .43, range: 112, damage: 15, shakeDistance: 2.5, shakeDuration: .12 },
    armageddon: { cost: 4, duration: 2.25, starts: .62, stops: .62, interval: Infinity, damage: 72, shakeDistance: 7, shakeDuration: .42 }
  };

  const element = id => document.getElementById(id);
  const root = document.documentElement;
  const battleScreen = element('battle-screen');
  const map = element('map');
  const terrain = element('terrain').getContext('2d');
  const canvas = element('battle').getContext('2d');
  const roadButtons = [...document.querySelectorAll('[data-road]')];
  const buyButtons = Object.fromEntries(Object.keys(towerTypes).map(type => [type, element(`buy-${type}`)]));
  const supportButtons = Object.fromEntries(Object.keys(supportTypes).map(type => [type, element(`cast-${type}`)]));
  const supportGroup = document.querySelector('.support-buttons');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const phoneLandscape = matchMedia('(pointer: coarse) and (orientation: landscape) and (max-width: 1100px) and (max-height: 520px)');
  const phonePortrait = matchMedia('(pointer: coarse) and (orientation: portrait) and (max-width: 520px)');
  const fullscreenDisplay = matchMedia('(display-mode: fullscreen)');
  const fullscreenButton = element('fullscreen');
  const screenHelp = element('screen-help');
  const appleMobile = /iPhone|iPod|iPad/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)');
  const installed = () => navigator.standalone || standalone.matches || fullscreenDisplay.matches;
  const gameTools = element('game-tools');
  const buildControl = element('build-control');
  const soundSettings = document.querySelector('.battle-sound');
  const fieldGuide = document.querySelector('.field-guide');
  const rotateScreen = element('rotate-screen');
  const screens = [element('title-screen'), element('campaign-screen'), battleScreen];
  const actionArt = new Image();
  actionArt.onload = () => root.classList.add('ui-art');
  actionArt.src = 'assets/ui/actions.png';
  for (const [type, button] of Object.entries(supportButtons)) {
    const { cost } = supportTypes[type];
    const price = `${cost} ${cost === 1 ? 'rune' : 'runes'}`;
    button.textContent += `, ${price}`;
    button.dataset.badge = cost;
  }
  for (const [type, button] of Object.entries(buyButtons)) button.dataset.badge = towerTypes[type].cost;
  const leaveDialog = element('leave-battle');
  const campaignView = campaign.create({ startBattle: enterBattle });
  let plotButtons;
  let stageIndex;
  let stage;
  let trails;
  let state;
  let triedFullscreen = false;
  let focusBeforeRotation;
  let audioPaused = false;

  function fullscreenAvailable() {
    return Boolean(document.fullscreenEnabled && root.requestFullscreen
      && (!fullscreenDisplay.matches || document.fullscreenElement));
  }

  function syncFullscreenButton() {
    const available = fullscreenAvailable();
    const active = Boolean(document.fullscreenElement);
    const showHelp = appleMobile && !installed() && !available;
    fullscreenButton.hidden = !active && !showHelp && (installed() || !available);
    element('rotate-tip').hidden = !showHelp;
    element('ios-steps').hidden = !appleMobile;
    fullscreenButton.dataset.action = active ? 'exit-fullscreen' : 'fullscreen';
    fullscreenButton.textContent = fullscreenButton.title = active ? 'Exit fullscreen'
      : showHelp ? 'How to play without browser bars' : 'Enter fullscreen';
  }

  function explainFullscreen() {
    if (!screenHelp.open && !leaveDialog.open && !phonePortrait.matches) {
      screenHelp.showModal();
      updateBattlePause();
    }
  }

  async function toggleFullscreen(automatic = false) {
    if (!fullscreenAvailable()) {
      if (!automatic) explainFullscreen();
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await root.requestFullscreen({ navigationUI: 'hide' });
      }
    } catch {
      if (!automatic && !document.fullscreenElement) explainFullscreen();
    }
  }

  function tryBattleFullscreen() {
    if (!phoneLandscape.matches || triedFullscreen || installed() || document.fullscreenElement
      || navigator.userActivation?.isActive === false || !fullscreenAvailable()) return;
    triedFullscreen = true;
    toggleFullscreen(true);
  }

  function updateBattlePause() {
    const shouldPause = Boolean(state && (phonePortrait.matches || screenHelp.open || leaveDialog.open));
    if (shouldPause === audioPaused) return;
    audioPaused = shouldPause;
    battleAudio.suspend(shouldPause);
  }

  function syncViewport() {
    const portrait = phonePortrait.matches;
    if (portrait && screenHelp.open) screenHelp.close();
    root.classList.toggle('phone-landscape', phoneLandscape.matches);
    root.classList.toggle('phone-portrait', portrait);
    if (portrait !== !rotateScreen.hidden) {
      if (portrait) focusBeforeRotation = document.activeElement;
      rotateScreen.hidden = !portrait;
      for (const screen of screens) screen.inert = portrait;
      gameTools.inert = portrait;
      if (portrait) element('rotate-heading').focus({ preventScroll: true });
      else {
        if (focusBeforeRotation?.isConnected && !focusBeforeRotation.closest('[hidden]')) {
          focusBeforeRotation.focus({ preventScroll: true });
        }
        focusBeforeRotation = null;
      }
    }
    if (portrait) element('rotate-copy').textContent = state ? 'Your battle is paused.' : 'Dragon Keep plays in landscape.';
    updateBattlePause();
    positionBuildMenu();
  }

  function makePlots() {
    plotButtons = stage.points.map(({ x, y }, index) => {
      const button = document.createElement('button');
      button.className = 'plot';
      button.type = 'button';
      button.setAttribute('aria-controls', 'build-control');
      button.style.left = `${x / battlefield.width * 100}%`;
      button.style.top = `${y / battlefield.height * 100}%`;
      button.addEventListener('click', event => {
        choosePlot(index);
        if (event.detail === 0 && state.selected === index) {
          const next = state.plots[index].tower ? element('upgrade') : buyButtons.ballista;
          (next.disabled ? element('close-build') : next).focus({ preventScroll: true });
        }
      });
      return button;
    });
    element('plots').replaceChildren(...plotButtons);
  }

  function loadStage(index) {
    stageIndex = index;
    stage = stages[index];
    battleAnimation.load();
    trails = makeTrails(stage);
    document.title = `Dragon Keep · ${stage.name}`;
    element('stage-name').textContent = stage.name;
    element('battle-heading').setAttribute('aria-label', `Dragon Keep, ${stage.name}`);
    map.dataset.stage = stage.id;
    battleScreen.dataset.stage = stage.id;
    element('terrain').setAttribute('aria-label', `Map of ${stage.name}. ${stage.description}`);
    const [keepX, keepY] = stage.routes.north.at(-1);
    const [offset, rise] = { ashglass: [41, 123], briarwater: [-15, 151], emberglass: [-32, 132], stormwatch: [34, 157] }[stage.id];
    const keepHealth = element('keep').closest('.keep-health');
    keepHealth.style.left = `${(keepX + offset) / battlefield.width * 100}%`;
    keepHealth.style.top = `${(keepY - rise) / battlefield.height * 100}%`;
    for (const road of ['north', 'south']) {
      const label = element(`label-${road}`);
      const coordinates = stage.labels?.[road];
      label.style.left = coordinates ? `${coordinates[0]}%` : '';
      label.style.top = coordinates ? `${coordinates[1]}%` : '';
    }
    drawGround(terrain, stage, trails);
    makePlots();
    reset();
  }

  function reset() {
    state = {
      keep: 12, gold: 150, wave: 0, activeRoad: 'north', selected: null,
      phase: 'ready', clock: 0, waveTime: 0, spawned: 0, queue: [],
      runes: 2, supportCooldown: 0, support: null,
      enemies: [], bolts: [], effects: [], reactions: [], plots: stage.points.map(point => ({ ...point, tower: null }))
    };
    resetSupportShake();
    element('result').hidden = true;
    element('plots').inert = false;
    battleAudio.startBattle();
    audioPaused = false;
    updateBattlePause();
    updateInterface();
    notice(stage.opening);
  }

  function notice(message) {
    element('field-message').textContent = message;
  }

  function plotName(index) {
    const { road, name } = stage.points[index];
    if (name) return name;
    const count = stage.points.slice(0, index + 1).filter(point => point.road === road).length;
    return `${road[0].toUpperCase()}${road.slice(1)} plot ${count}`;
  }

  function updatePlot(index) {
    const button = plotButtons[index];
    const { tower, road } = state.plots[index];
    button.setAttribute('aria-pressed', String(index === state.selected));
    button.classList.toggle('tower', Boolean(tower));
    button.classList.toggle('powered', Boolean(tower) && road === state.activeRoad);
    button.dataset.type = tower?.type ?? '';
    if (!tower) {
      button.dataset.action = 'plot';
      button.replaceChildren();
      button.setAttribute('aria-label', `${plotName(index)}, empty`);
      return;
    }
    delete button.dataset.action;
    let icon = button.querySelector('.tower-picture');
    if (!icon || icon.dataset.type !== tower.type) {
      icon = document.createElement('canvas');
      icon.className = 'tower-picture';
      icon.width = 150;
      icon.height = 144;
      icon.dataset.type = tower.type;
      icon.setAttribute('aria-hidden', 'true');
      drawTower(icon, tower.type);
      const level = document.createElement('span');
      level.className = 'tower-level';
      level.setAttribute('aria-hidden', 'true');
      button.replaceChildren(icon, level);
    }
    button.querySelector('.tower-level').textContent = `L${tower.level}`;
    button.setAttribute('aria-label', `${plotName(index)}, ${towerTypes[tower.type].name}, level ${tower.level}${road === state.activeRoad ? ', powered' : ''}`);
  }

  function updateDefences() {
    const { selected, plots, gold, phase } = state;
    const tower = plots[selected]?.tower;
    const canAct = phase === 'ready' || phase === 'running';
    buildControl.hidden = selected === null || !canAct;
    element('tower-options').hidden = Boolean(tower);
    element('tower-upgrade').hidden = !tower;
    if (tower) {
      element('selection').textContent = `${plotName(selected)} · ${towerTypes[tower.type].name} L${tower.level}`;
      const cost = upgradeCosts[tower.level - 1];
      const upgradeButton = element('upgrade');
      upgradeButton.textContent = cost ? `Upgrade to level ${tower.level + 1}, ${cost} gold` : 'Maximum level';
      upgradeButton.disabled = !canAct || !cost || gold < cost;
      upgradeButton.title = `${upgradeButton.textContent}. ${towerTypes[tower.type].upgrade}`;
      upgradeButton.dataset.badge = cost ?? 'MAX';
    } else {
      element('selection').textContent = selected === null ? 'Select a plot on the map.' : `${plotName(selected)} · Empty`;
    }
    for (const [type, button] of Object.entries(buyButtons)) {
      button.disabled = !canAct || selected === null || gold < towerTypes[type].cost;
    }
    positionBuildMenu();
  }

  function positionBuildMenu() {
    if (buildControl.hidden || battleScreen.hidden) return;
    const { x, y } = state.plots[state.selected];
    const bounds = map.getBoundingClientRect();
    const above = y > battlefield.height / 2;
    const tower = plotButtons[state.selected].querySelector('.tower-picture');
    const plotY = bounds.top + y * bounds.height / battlefield.height;
    const menuY = above && tower ? tower.getBoundingClientRect().top - 8 : plotY + (above ? -24 : 24);
    buildControl.toggleAttribute('data-above', above);
    buildControl.style.setProperty('--build-x', `${bounds.left + x * bounds.width / battlefield.width}px`);
    buildControl.style.setProperty('--build-y', `${menuY}px`);
  }

  function closeBuildMenu(restoreFocus = false) {
    if (state?.selected == null) return;
    const index = state.selected;
    state.selected = null;
    updatePlot(index);
    updateDefences();
    if (restoreFocus) plotButtons[index].focus({ preventScroll: true });
  }

  function updateResources() {
    element('keep').textContent = state.keep;
    element('keep').closest('.keep-health').setAttribute('aria-label', `Keep health: ${state.keep} of 12`);
    element('gold').textContent = state.gold;
    element('wave').innerHTML = `${state.phase === 'ready' ? state.wave : state.wave + 1} <small>/ ${stage.waves.length}</small>`;
  }

  function updateWave() {
    const { waves } = stage;
    const wave = waves[state.wave];
    const running = state.phase === 'running';
    const ended = state.phase === 'won' || state.phase === 'lost';
    element('wave-title').textContent = `Wave ${state.wave + 1} of ${waves.length}`;
    element('wave-description').textContent = running ? wave.name : wave.forecast;
    const start = element('start');
    start.disabled = running || ended;
    start.title = running ? 'Wave in progress' : ended ? 'Run ended' : `Start wave ${state.wave + 1}`;
    start.textContent = start.title;
    start.dataset.badge = state.wave + 1;
    updateWaveProgress();
  }

  function updateWaveProgress() {
    const total = state.queue.length;
    const remaining = total - state.spawned + state.enemies.length;
    const showProgress = total > 0 && state.phase !== 'ready';
    element('wave-count').textContent = showProgress ? `${remaining} remaining` : '';
    element('wave-progress').style.width = showProgress ? `${(total - remaining) / total * 100}%` : '0%';
  }

  function supportLeader(road) {
    let leader = null;
    for (const enemy of state.enemies) {
      if ((road && enemy.road !== road) || enemy.hp <= 0 || enemy.escaped
        || enemy.x < 0 || enemy.x > battlefield.width || enemy.y < 0 || enemy.y > battlefield.height) continue;
      if (!leader || enemy.remaining < leader.remaining) leader = enemy;
    }
    return leader;
  }

  function updateSupport() {
    const { activeRoad, phase } = state;
    const cooldown = Math.ceil(state.supportCooldown);
    const running = phase === 'running';
    const roadTarget = running && !cooldown && supportLeader(activeRoad);
    const anyTarget = roadTarget || (running && !cooldown && supportLeader());
    for (const [type, button] of Object.entries(supportButtons)) {
      const disabled = state.runes < supportTypes[type].cost || !(type === 'armageddon' ? anyTarget : roadTarget);
      if (button.disabled !== disabled) button.disabled = disabled;
    }
    const cast = state.support?.wave === state.wave ? state.support : null;
    const progress = !cast ? '' : cast.type === 'dragon' ? `Dragon sweeping ${cast.road} road. `
      : cast.type === 'firestorm' ? `Firestorm on ${cast.road} road. ` : 'Armageddon on both roads. ';
    const message = phase === 'ready' ? (cooldown ? `Cooldown resumes next wave (${cooldown}s).` : 'Available during a wave.')
      : !running ? 'Battle ended.'
        : cooldown ? `${progress}${cooldown}s cooldown remaining.`
          : !state.runes ? 'Clear the wave to earn a rune.'
            : roadTarget ? `Targeting ${activeRoad} road.` : `Waiting for enemies on ${activeRoad} road.`;
    const status = element('support-status');
    if (status.textContent !== message) status.textContent = message;
    const counter = element('support-runes');
    if (Number(counter.textContent) !== state.runes) counter.textContent = state.runes;
    const cooldownLabel = running && cooldown ? `${cooldown}s` : '';
    if (supportGroup.dataset.cooldown !== cooldownLabel) supportGroup.dataset.cooldown = cooldownLabel;
  }

  function updateInterface() {
    map.dataset.activeRoad = state.activeRoad;
    roadButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.road === state.activeRoad));
      button.disabled = state.phase === 'won' || state.phase === 'lost';
    });
    state.plots.forEach((_, index) => updatePlot(index));
    updateDefences();
    updateResources();
    updateWave();
    supportButtons.dragon.title = `${supportButtons.dragon.textContent} · Sweeps ${state.activeRoad} road`;
    supportButtons.firestorm.title = `${supportButtons.firestorm.textContent} · Burns a group on ${state.activeRoad} road`;
    supportButtons.armageddon.title = `${supportButtons.armageddon.textContent} · Strikes both roads`;
    updateSupport();
  }

  function choosePlot(index) {
    if (state.phase === 'won' || state.phase === 'lost') return;
    if (state.selected === index) {
      closeBuildMenu();
      return;
    }
    state.selected = index;
    state.plots.forEach((_, plotIndex) => updatePlot(plotIndex));
    updateDefences();
    const { tower } = state.plots[index];
    notice(tower ? `${towerTypes[tower.type].name} L${tower.level} selected.` : `${plotName(index)} selected. Choose a tower.`);
  }

  function switchMagic(road) {
    if (state.activeRoad === road || state.phase === 'won' || state.phase === 'lost') return;
    state.activeRoad = road;
    battleAudio.play('magic-switch');
    updateInterface();
    notice(`Magic flows to the ${road} road.`);
  }

  function build(type) {
    const { selected, plots } = state;
    const cost = towerTypes[type].cost;
    if (buyButtons[type].disabled || plots[selected].tower || state.gold < cost) return;
    plots[selected].tower = { type, level: 1, cooldown: 0 };
    battleAudio.play('tower-place');
    state.gold -= cost;
    updateInterface();
    closeBuildMenu(true);
    notice(`${towerTypes[type].name} built on the ${plots[selected].road} road.`);
  }

  function upgrade() {
    if (state.selected === null || element('upgrade').disabled) return;
    const { tower } = state.plots[state.selected];
    state.gold -= upgradeCosts[tower.level - 1];
    tower.level += 1;
    battleAudio.play('tower-upgrade');
    updateInterface();
    if (element('upgrade').disabled) plotButtons[state.selected].focus();
    notice(`${towerTypes[tower.type].name} upgraded to level ${tower.level}.`);
  }

  function startWave() {
    if (state.phase !== 'ready') return;
    tryBattleFullscreen();
    closeBuildMenu();
    state.queue = stage.waves[state.wave].groups.flatMap(([start, route, type, count, spacing]) =>
      Array.from({ length: count }, (_, index) => ({ time: start + index * spacing, route, type }))
    ).sort((a, b) => a.time - b.time);
    state.waveTime = 0;
    state.spawned = 0;
    state.phase = 'running';
    battleAudio.play('wave-start');
    updateInterface();
    notice(`Wave ${state.wave + 1} has begun.`);
  }

  function endRun(won) {
    state.phase = won ? 'won' : 'lost';
    battleAudio.finishBattle(won);
    if (won) campaignView.markCleared(stage.id);
    element('result-label').textContent = won ? 'VICTORY' : 'DEFEAT';
    element('result-title').textContent = won ? 'The keep stands' : 'The keep has fallen';
    element('result-copy').textContent = won
      ? `You held ${stage.name} through all five waves with ${state.keep} keep health remaining.`
      : `The attackers broke through on wave ${state.wave + 1}.`;
    element('next-stage').hidden = !won || stageIndex === stages.length - 1;
    element('plots').inert = true;
    element('result').hidden = false;
    updateInterface();
    element('restart').focus();
  }

  function finishWave() {
    state.runes += 1;
    state.bolts.length = 0;
    if (state.wave === stage.waves.length - 1) {
      endRun(true);
      return;
    }
    const reward = 27 + state.wave * 4;
    state.gold += reward;
    state.wave += 1;
    state.phase = 'ready';
    updateInterface();
    notice(`Wave cleared. You earned ${reward} gold and 1 rune.`);
  }

  function castSupport(type) {
    const spec = supportTypes[type];
    if (state.phase !== 'running' || state.supportCooldown > 0 || state.runes < spec.cost) return;
    const road = state.activeRoad;
    const leader = supportLeader(type === 'armageddon' ? undefined : road);
    if (!leader) return;
    const cast = {
      type, road, wave: state.wave, started: state.clock, duration: spec.duration, nextHit: spec.starts,
      hitAt: -Infinity, shakeAt: -Infinity, x: leader.x, y: leader.y, radius: spec.range, impactAge: spec.starts,
      grounds: [], impacts: []
    };
    if (type === 'dragon') {
      cast.routes = Object.values(trails).filter(trail => trail.road === road);
      positionDragon(cast, 0);
      cast.wing = -1;
      battleAudio.support('cry', cast.dragonX);
    } else if (type === 'firestorm') {
      cast.strikes = [];
      for (let at = spec.starts; at <= spec.stops; at += spec.interval) {
        const i = cast.strikes.length;
        const r = i ? spec.range * (.23 + .09 * (i % 4)) : 0;
        cast.strikes.push({ at, x: cast.x + Math.cos(i * 2.4) * r, y: cast.y + Math.sin(i * 2.4) * r * .7 });
      }
    }
    if (type === 'armageddon') battleAudio.support('charge', battlefield.width / 2);
    state.support = cast;
    state.runes -= spec.cost;
    state.supportCooldown = supportCooldown;
    updateSupport();
    const message = type === 'dragon' ? `The dragon is sweeping the ${road} road.`
      : type === 'firestorm' ? `Firestorm is burning the ${road} road.` : 'Armageddon is descending on both roads.';
    notice(message);
  }

  function flightProgress(age) {
    const { starts, stops } = supportTypes.dragon;
    return Math.max(0, Math.min(1, (age - starts) / (stops - starts)));
  }

  function positionDragon(cast, age) {
    const spec = supportTypes.dragon;
    const progress = flightProgress(age);
    const landings = cast.routes.map(trail => position(trail, trail.length * (1 - progress)));
    // Merge visible plumes where the two northern branches share a road.
    cast.grounds = landings.filter(([x, y], index) => index === 0 || Math.hypot(x - landings[0][0], y - landings[0][1]) > 42);
    const [x, y] = landings[0];
    const entry = Math.max(0, 1 - age / spec.starts);
    const exit = Math.max(0, (age - spec.stops) / (spec.duration - spec.stops));
    cast.dragonX = x + 48 + entry * 220 - exit * 260;
    cast.dragonY = Math.max(86, y - 97) + (reducedMotion.matches ? 0 : Math.sin(age * 11 * Math.PI / 4) * 6);
    cast.breathing = age >= spec.starts && age <= spec.stops;
  }

  function advanceSupport(dt) {
    state.supportCooldown = Math.max(0, state.supportCooldown - dt);
    const cast = state.support;
    if (!cast || cast.wave !== state.wave) return;
    const age = state.clock - cast.started;
    const spec = supportTypes[cast.type];
    if (cast.type === 'dragon' && age < spec.duration) {
      const wing = Math.floor(age * 11 / 8);
      if (wing !== cast.wing) {
        cast.wing = wing;
        battleAudio.support('wing', cast.dragonX);
      }
    }
    if (cast.type === 'firestorm') {
      // Follow the visible descent. Never play a late whistle over contact.
      const next = cast.strikes.findIndex(strike => strike.at === cast.nextHit);
      const elapsed = age - (cast.nextHit - .28);
      if (next >= 0 && elapsed >= 0 && elapsed < .274 && !cast.strikes[next].whistled) {
        cast.strikes[next].whistled = true;
        battleAudio.support('dive', cast.strikes[next].x, { hit: next, offset: elapsed });
      }
    }
    if (age < cast.nextHit || cast.nextHit > spec.stops) return;
    if (cast.type === 'firestorm') {
      const strike = cast.strikes.find(s => s.at === cast.nextHit);
      cast.shakeAt = age;
      battleAudio.support('stone', strike.x, { hit: cast.strikes.indexOf(strike) });
    } else if (cast.type === 'dragon') {
      positionDragon(cast, age);
      cast.impacts = cast.impacts.filter(mark => age - mark.at < .6);
      for (const [x, y] of cast.grounds) cast.impacts.push({ x, y, at: age });
      battleAudio.support('fire', cast.dragonX, { offset: cast.nextHit - spec.starts });
    } else {
      battleAudio.support('discharge', battlefield.width / 2);
    }
    const progress = cast.type === 'dragon' ? flightProgress(cast.nextHit) : 0;
    cast.nextHit += spec.interval;
    if (cast.type === 'armageddon') cast.impacts = [];
    for (const enemy of state.enemies) {
      if (enemy.escaped || enemy.hp <= 0) continue;
      if (cast.type === 'dragon' && (enemy.road !== cast.road
        || Math.abs(enemy.remaining - enemy.trail.length * progress) > spec.range)) continue;
      if (cast.type === 'firestorm' && Math.hypot(enemy.x - cast.x, enemy.y - cast.y) > spec.range) continue;
      dealDamage(enemy, spec.damage);
      if (cast.type !== 'firestorm') cast.shakeAt = age;
      cast.hitAt = age;
      if (cast.type === 'armageddon') cast.impacts.push([enemy.x, enemy.y]);
    }
  }

  function getRange(tower) {
    return towerTypes[tower.type].range + (tower.level - 1) * 13;
  }

  function queueReaction(enemy, type, duration) {
    if (!battleAnimation.hasEnemy(enemy.type)) return;
    state.reactions.push({ enemy, type, started: state.clock, ends: state.clock + duration });
  }

  function dealDamage(enemy, damage) {
    enemy.hp -= damage;
    enemy.hitAt = state.clock;
  }

  function findLeader({ road, x, y, tower }, range) {
    let leader = null;
    for (const enemy of state.enemies) {
      if (tower?.type === 'ballista' && enemy.incoming >= enemy.hp) continue;
      if (enemy.escaped || enemy.hp <= 0 || enemy.road !== road || Math.hypot(enemy.x - x, enemy.y - y) > range) continue;
      if (!leader || enemy.remaining < leader.remaining) leader = enemy;
    }
    return leader;
  }

  function chainLightning(leader, damage) {
    const targets = [];
    let target = leader;
    for (let hop = 0; target && hop < chainStrengths.length; hop++) {
      targets.push(target);
      dealDamage(target, Math.round(damage * chainStrengths[hop]));
      if (hop === chainStrengths.length - 1) break;
      let neighbor = null;
      let closest = chainRange;
      for (const enemy of state.enemies) {
        if (enemy.escaped || enemy.hp <= 0 || enemy.road !== leader.road || targets.includes(enemy)) continue;
        const gap = Math.hypot(enemy.x - target.x, enemy.y - target.y);
        if (gap <= closest) {
          neighbor = enemy;
          closest = gap;
        }
      }
      target = neighbor;
    }
    return targets.map(enemy => [enemy.x, enemy.y - 12]);
  }

  function launchBolt(plot, target, damage, powered) {
    const { tower, x, y } = plot;
    const originY = y - 49;
    const duration = .11 + Math.hypot(target.x - x, target.y - y) * .00125;
    const travel = target.stats.speed * (duration - target.chill * Math.min(duration, Math.max(0, target.chillTimer)));
    const [tx, ty] = position(target.trail, target.distance + travel);
    const height = target.stats.boltMultiplier ? 15 : 12;
    const lift = duration * duration * 205;
    tower.aim = Math.atan2(ty - height - originY, tx - x);
    const reserved = Math.round(damage * (target.stats.boltMultiplier || 1));
    target.incoming = (target.incoming || 0) + reserved;
    state.bolts.push({
      x: x + Math.cos(tower.aim) * 14, y: originY + Math.sin(tower.aim) * 14,
      tx, ty: ty - height, lift, height, target, powered, reserved, duration, fired: state.clock
    });
    battleAudio.play('ballista-shot');
  }

  function advanceBolts() {
    state.bolts = state.bolts.filter(shot => {
      const { target, duration, fired, height, reserved } = shot;
      const alive = !target.escaped && target.hp > 0;
      // Reconcile changes in chill during flight, including turns in the road.
      if (alive) {
        const left = Math.max(0, duration - (state.clock - fired));
        const travel = target.stats.speed * (left - target.chill * Math.min(left, Math.max(0, target.chillTimer)));
        const [x, y] = position(target.trail, target.distance + travel);
        shot.tx = x;
        shot.ty = y - height;
      }
      if (state.clock - fired < duration) return true;
      target.incoming -= reserved;
      if (alive) {
        const armor = target.stats.boltMultiplier;
        if (armor) target.blockAt = state.clock;
        dealDamage(target, reserved);
        battleAudio.play('ballista-impact');
        state.effects.push({ type: 'splinters', x: shot.tx, y: shot.ty, powered: shot.powered, duration: .24, life: .24 });
      }
      return false;
    });
  }

  function drawBolt({ x, y, tx, ty, lift, duration, fired, powered }) {
    const t = (state.clock - fired) / duration;
    const dx = tx - x, dy = ty - y;
    const point = u => [x + dx * u, y + dy * u - 4 * lift * u * (1 - u)];
    const [px, py] = point(t);
    const accent = powered ? '#aaffcc' : '#ffd888';
    canvas.save();
    if (!reducedMotion.matches) {
      for (let i = 0; i < 7; i++) {
        canvas.globalAlpha = .5 - i * .07;
        drawLine(canvas, [point(Math.max(0, t - i * .05)), point(Math.max(0, t - (i + 1) * .05))], accent, 2);
      }
      canvas.globalAlpha = 1;
      ellipse(canvas, px, y + dy * t + 49 * (1 - t) + 12 * t, 8, 2, '#23131455');
    }
    canvas.translate(px, py);
    canvas.rotate(Math.atan2(dy - 4 * lift * (1 - 2 * t), dx));
    drawLine(canvas, [[-25, 0], [-4, 0]], '#331e16', 4);
    drawLine(canvas, [[-25, -.5], [-4, -.5]], accent, 1.6);
    polygon(canvas, [[1, 0], [-9, -4], [-7, 0], [-9, 4]], '#41261a');
    polygon(canvas, [[0, 0], [-8, -3], [-6, 1]], '#fffbe2');
    polygon(canvas, [[-18, 0], [-26, -4], [-24, 0], [-26, 4]], accent);
    canvas.restore();
  }

  function advanceWave(dt) {
    state.waveTime += dt;
    while (state.spawned < state.queue.length && state.queue[state.spawned].time <= state.waveTime) {
      const { route, type } = state.queue[state.spawned];
      state.spawned += 1;
      const stats = enemyTypes[type];
      const trail = trails[route];
      const [x, y] = position(trail, 0);
      state.enemies.push({ road: trail.road, trail, type, stats, hp: stats.health, distance: 0, remaining: trail.length, chill: 0, chillTimer: 0, x, y });
    }

    let knocked = false;
    for (const enemy of state.enemies) {
      enemy.chillTimer -= dt;
      enemy.distance += enemy.stats.speed * dt * (enemy.chillTimer > 0 ? 1 - enemy.chill : 1);
      [enemy.x, enemy.y] = position(enemy.trail, enemy.distance);
      enemy.remaining = enemy.trail.length - enemy.distance;
      if (enemy.remaining > 0) continue;
      enemy.escaped = true;
      queueReaction(enemy, 'strike', battleAnimation.strikeDuration);
      state.keep = Math.max(0, state.keep - enemy.stats.damage);
      state.effects.push({ type: 'impact', x: 905, y: 333, life: .62, duration: .62 });
      knocked = true;
    }
    if (knocked) {
      battleAudio.play('keep-hit');
      updateResources();
      notice(`Enemies reached the keep. ${state.keep} keep health remains.`);
      if (state.keep === 0) {
        endRun(false);
        return;
      }
    }

    const previousCount = state.enemies.length;
    advanceBolts();
    advanceSupport(dt);
    for (const plot of state.plots) {
      const { tower, road, x, y } = plot;
      if (!tower) continue;
      const powered = road === state.activeRoad;
      tower.cooldown = Math.max(0, tower.cooldown - dt * (powered ? 1.58 : 1));
      if (tower.cooldown > 0) continue;
      const range = getRange(tower);
      const leader = findLeader(plot, range);
      if (!leader) continue;
      const spec = towerTypes[tower.type];
      tower.cooldown = spec.interval;
      tower.firedAt = state.clock;
      const damage = spec.damage + (tower.level - 1) * spec.damageStep;
      if (tower.type === 'ballista') {
        launchBolt(plot, leader, damage, powered);
        continue;
      } else if (tower.type === 'frost') {
        battleAudio.play('frost-pulse');
        for (const enemy of state.enemies) {
          if (enemy.escaped || enemy.hp <= 0 || enemy.road !== road || Math.hypot(leader.x - enemy.x, leader.y - enemy.y) > 36) continue;
          dealDamage(enemy, damage);
          enemy.chill = .34 + (tower.level - 1) * .08;
          enemy.chillTimer = powered ? 2.05 : 1.2;
        }
      } else {
        battleAudio.play('lightning');
        const chain = chainLightning(leader, damage);
        state.effects.push({ type: 'lightning', x, y, chain, powered, duration: .24, life: .24 });
        continue;
      }
      state.effects.push({ type: tower.type, x, y, toX: leader.x, toY: leader.y - (leader.stats.boltMultiplier ? 15 : 0), powered, duration: .39, life: .39 });
    }

    const defeated = state.enemies.filter(enemy => !enemy.escaped && enemy.hp <= 0);
    for (const enemy of defeated) {
      queueReaction(enemy, 'defeat', battleAnimation.defeatDuration);
      state.gold += enemy.stats.bounty;
      state.effects.push({ type: 'gold', x: enemy.x, y: enemy.y, value: enemy.stats.bounty, life: .74, duration: .74 });
    }
    if (defeated.length) {
      battleAudio.play('enemy-defeat');
      updateDefences();
      updateResources();
    }
    state.enemies = state.enemies.filter(enemy => !enemy.escaped && enemy.hp > 0);
    if (previousCount !== state.enemies.length) updateWaveProgress();
    if (state.enemies.length === 0 && state.spawned === state.queue.length) finishWave();
    else updateSupport();
  }

  function drawEnemy(enemy) {
    if (enemy.escaped) return;
    const { x, y, type, hp, stats, chillTimer } = enemy;
    const animated = battleAnimation.hasEnemy(type);
    if (animated) battleAnimation.drawEnemy(canvas, enemy, state.clock);
    canvas.save();
    canvas.translate(x, y);
    if (!animated) {
      ellipse(canvas, 0, 5, type === 'cragback' ? 21 : 13, 6, '#2a2722b6');
      const bob = Math.sin(enemy.distance * .26) * 1.7;
      canvas.save();
      canvas.translate(0, bob - 3);
      drawLegacyEnemy(enemy);
      canvas.restore();
    }
    if (type === 'wardbearer') {
      const blockAge = state.clock - (enemy.blockAt ?? -Infinity);
      if (blockAge >= 0 && blockAge < .23) {
        const fade = 1 - blockAge / .23;
        ellipse(canvas, 0, -16, 20 + blockAge * 28, 13 + blockAge * 20, `rgba(255,203,102,${fade * .30})`);
        drawLine(canvas, [[-12, -16], [-7, -24], [7, -24], [12, -16], [7, -9], [0, -6], [-7, -9], [-12, -16]], `rgba(255,225,139,${fade})`, 3);
      }
      const top = (animated ? animatedHealthBar : fallbackHealthBar).wardbearer + 7;
      const shield = [[-6, top], [6, top], [6, top + 5], [0, top + 10], [-6, top + 5], [-6, top]];
      drawLine(canvas, shield, '#473048', 2.5);
      polygon(canvas, shield, '#e4b264');
    }
    if (chillTimer > 0) {
      ellipse(canvas, -9, -8, 3, 3, '#b9edebc0');
      ellipse(canvas, 5, 4, 2.5, 2.5, '#b9edebc0');
    }
    if (hp < stats.health) {
      const top = (animated ? animatedHealthBar : fallbackHealthBar)[type];
      drawLine(canvas, [[-10, top], [10, top]], '#29302a', 3.7);
      drawLine(canvas, [[-10, top], [-10 + 20 * hp / stats.health, top]], chillTimer > 0 ? '#abf5fa' : '#f2c889', 2);
    }
    canvas.restore();
  }

  function drawLegacyEnemy(enemy) {
    const { type } = enemy;
    if (type === 'skitter' || type === 'rushling') {
      const rushling = type === 'rushling';
      if (rushling) canvas.scale(.72, .72);
      const step = Math.sin(enemy.distance * .35) * 4;
      drawLine(canvas, [[-14, 8 + step], [-9, 1], [1, 0], [8, 2], [14, 8 - step]], '#402a2a', 3);
      drawLine(canvas, [[-9, 9 - step], [-4, 0], [3, 0], [11, -3], [15, 3 + step]], '#764635', 2.6);
      ellipse(canvas, -4, -3, 10.5, 7.6, rushling ? '#4d4c88' : '#884c40');
      polygon(canvas, [[-12, -7], [-4, -15], [5, -6], [-2, -2]], rushling ? '#86acf5' : '#bd7848');
      polygon(canvas, [[3, -4], [11, -8], [16, -2], [8, 3]], rushling ? '#6488cc' : '#a76143');
      ellipse(canvas, 12, -3.4, 2.1, 1.65, '#ffdf7d');
    } else if (type === 'brambleguard') {
      const step = Math.sin(enemy.distance * .24) * 3;
      drawLine(canvas, [[-8, 7 + step], [-7, -2], [5, -2], [7, 7 - step]], '#504132', 5.5);
      polygon(canvas, [[-11, -4], [-10, -17], [-1, -22], [9, -16], [13, -8], [7, 3], [-6, 1]], '#667147');
      polygon(canvas, [[-10, -16], [-13, -24], [-7, -22], [-5, -27], [-1, -20], [4, -24], [7, -15], [-1, -11]], '#9da468');
      polygon(canvas, [[5, -15], [12, -15], [17, -7], [11, -3], [5, -7]], '#6c5036');
      ellipse(canvas, 12, -10, 2.1, 1.5, '#f7cb72');
      drawLine(canvas, [[-10, -8], [-6, -5], [-2, -8]], '#bdac6c', 1.4);
    } else if (type === 'wardbearer') {
      const step = Math.sin(enemy.distance * .23) * 3;
      drawLine(canvas, [[-10, 7 + step], [-7, -5], [8, -5], [11, 8 - step]], '#40334e', 7);
      polygon(canvas, [[-14, -7], [-10, -22], [3, -27], [13, -16], [15, -3], [-3, 2]], '#625379');
      polygon(canvas, [[2, -21], [19, -24], [23, -15], [21, -4], [13, 2], [5, -6]], '#e4b264');
      drawLine(canvas, [[12, -19], [14, -7]], '#fff1b8', 2);
    } else {
      const step = Math.sin(enemy.distance * .21) * 3;
      drawLine(canvas, [[-13, 9 + step], [-11, -6], [9, -6], [13, 9 - step]], '#443d41', 8);
      polygon(canvas, [[-20, -2], [-19, -17], [-12, -23], [-10, -30], [-1, -27], [4, -31], [11, -23], [17, -20], [18, -6], [7, 2]], '#625568');
      polygon(canvas, [[-20, -15], [-11, -24], [-3, -22], [-5, -11], [-11, -6]], '#8c7380');
      polygon(canvas, [[-4, -12], [-1, -25], [6, -26], [10, -19], [6, -11]], '#9e8389');
      polygon(canvas, [[8, -16], [17, -18], [23, -13], [21, -4], [12, -3]], '#7c5961');
      drawLine(canvas, [[14, -12], [20, -11]], '#f3a58b', 2);
      drawLine(canvas, [[-16, -4], [-11, -6], [-8, -3]], '#b38c81', 1.5);
    }
  }

  function towerPreparing(plot) {
    if (state.phase !== 'running') return false;
    const { tower, road, x, y } = plot;
    const leadTime = battleAnimation.towerPrep;
    const cooldown = tower.cooldown / (road === state.activeRoad ? 1.58 : 1);
    if (cooldown > leadTime) return false;
    const range = getRange(tower);
    if (findLeader(plot, range)) return true;
    // Anticipate targets approaching range for a tower whose next shot is already available.
    return state.enemies.some(enemy => {
      const speed = enemy.stats.speed * (enemy.chillTimer > 0 ? 1 - enemy.chill : 1);
      if (enemy.road !== road || enemy.escaped || enemy.remaining <= speed * leadTime
        || Math.hypot(enemy.x - x, enemy.y - y) > range + speed * leadTime) return false;
      const [nextX, nextY] = position(enemy.trail, enemy.distance + speed * leadTime);
      return Math.hypot(nextX - x, nextY - y) <= range;
    });
  }

  function drawEffect(effect) {
    const { type, x, y, toX, toY, life, duration, powered, value, chain } = effect;
    const age = 1 - life / duration;
    canvas.save();
    canvas.globalAlpha = Math.min(1, life / duration * 1.8);
    if (type === 'splinters') {
      if (!reducedMotion.matches) {
        for (let i = 0; i < 9; i++) {
          const angle = i * 2.4;
          const r = (6 + i * 2) * Math.sqrt(age);
          const tip = d => [x + Math.cos(angle) * d, y + Math.sin(angle) * d + age * age * 10];
          drawLine(canvas, [tip(r * .6), tip(r)], powered ? '#adffca' : '#ffdd84', 2);
        }
      }
      ellipse(canvas, x, y, 6 * (1 - age), 6 * (1 - age), '#fff5cd');
    } else if (type === 'frost') {
      drawLine(canvas, [[x, y - 8], [toX, toY]], powered ? '#c4ffd9' : '#a8e8ff', 2);
      ellipse(canvas, toX, toY, 11 + 22 * age, 6 + 12 * age, '#9ef1ed55');
    } else if (type === 'lightning') {
      let [fromX, fromY] = [x, y - 18];
      for (const [index, [endX, endY]] of chain.entries()) {
        const dx = endX - fromX;
        const dy = endY - fromY;
        const path = [[fromX, fromY], [fromX + dx * .35 - dy * .12, fromY + dy * .35 + dx * .12],
          [fromX + dx * .62 + dy * .12, fromY + dy * .62 - dx * .12], [endX, endY]];
        drawLine(canvas, path, '#35245e', 7 - index);
        drawLine(canvas, path, powered ? '#c3adff' : '#9693fc', 4 - index * .5);
        drawLine(canvas, path, '#fff4ff', 1.7);
        ellipse(canvas, endX, endY, 4 + age * 4, 4 + age * 4, '#f7e3ffbb');
        [fromX, fromY] = [endX, endY];
      }
    } else if (type === 'gold') {
      canvas.font = 'bold 15px system-ui, sans-serif';
      canvas.textAlign = 'center';
      canvas.fillStyle = '#ffde96';
      canvas.strokeStyle = '#283125';
      canvas.lineWidth = 3;
      canvas.strokeText(`+${value}`, x, y - 9 - age * 30);
      canvas.fillText(`+${value}`, x, y - 9 - age * 30);
    } else {
      ellipse(canvas, x, y, 13 + age * 27, 9 + age * 13, '#f59c6175');
    }
    canvas.restore();
  }

  function draw() {
    canvas.clearRect(0, 0, battlefield.width, battlefield.height);
    battlefield.drawAmbience?.(canvas, stage, state.clock, reducedMotion.matches);
    canvas.shadowBlur = 10;
    canvas.shadowColor = '#a0f0bbad';
    const activeTrails = Object.values(trails).filter(trail => trail.road === state.activeRoad);
    for (const trail of activeTrails) drawLine(canvas, trail.path.slice(0, -32), '#adf3c59f', 3);
    canvas.shadowBlur = 0;
    for (const [index, trail] of activeTrails.entries()) {
      const starts = index === 0 ? [110, 330, 540, 700] : [370, 510, 665];
      for (const start of starts) {
        const [x, y] = position(trail, start + (state.clock * 47) % 67);
        ellipse(canvas, x, y, 4, 2.2, '#e1ffd9');
      }
    }
    const plot = state.plots[state.selected];
    if (plot?.tower) {
      canvas.beginPath();
      canvas.arc(plot.x, plot.y, getRange(plot.tower), 0, Math.PI * 2);
      canvas.fillStyle = '#ead59f14';
      canvas.fill();
      canvas.setLineDash([5, 6]);
      canvas.strokeStyle = '#ecd0a479';
      canvas.lineWidth = 1.4;
      canvas.stroke();
      canvas.setLineDash([]);
    }
    const actors = state.enemies.map(enemy => ({ enemy }));
    for (const reaction of state.reactions) actors.push(reaction);
    actors.sort((a, b) => a.enemy.y - b.enemy.y);
    for (const actor of actors) {
      if (actor.type) battleAnimation.drawEnemy(canvas, actor.enemy, state.clock, actor);
      else drawEnemy(actor.enemy);
    }
    state.plots.forEach((plot, index) => {
      if (!plot.tower) return;
      const icon = plotButtons[index].querySelector('.tower-picture');
      const { tower, x, y } = plot;
      if (tower.type === 'ballista' && state.clock - (tower.firedAt ?? -Infinity) > .24) {
        const range = getRange(tower);
        const target = findLeader(plot, range) ?? findLeader(plot, range + 85);
        if (target) tower.aim = Math.atan2(target.y - (target.stats.boltMultiplier ? 15 : 0) - y + 49, target.x - x);
      }
      battleAnimation.drawTower(icon.getContext('2d'), tower, state.clock, towerPreparing(plot));
    });
    state.bolts.forEach(drawBolt);
    state.effects.forEach(drawEffect);
    drawSupport();
  }

  function resetSupportShake() {
    if (!map.style.getPropertyValue('--shake-x')) return;
    map.style.removeProperty('--shake-x');
    map.style.removeProperty('--shake-y');
  }

  function drawSupport() {
    const cast = state.support;
    if (!cast) return;
    const age = state.clock - cast.started;
    if (age >= cast.duration) {
      state.support = null;
      resetSupportShake();
      return;
    }
    if (cast.type === 'dragon') positionDragon(cast, age);
    const shakeAge = age - cast.shakeAt;
    const { shakeDistance, shakeDuration } = supportTypes[cast.type];
    if (shakeAge < shakeDuration && !reducedMotion.matches) {
      const strength = shakeDistance * (1 - shakeAge / shakeDuration);
      map.style.setProperty('--shake-x', `${Math.sin(age * 124) * strength}px`);
      map.style.setProperty('--shake-y', `${Math.sin(age * 87) * strength * .65}px`);
    } else {
      resetSupportShake();
    }
    battlefield.drawSupport?.(canvas, cast, age, reducedMotion.matches);
  }

  let previousTime;
  let frameId;

  function enterBattle(index) {
    tryBattleFullscreen();
    const wasInBattle = Boolean(state);
    loadStage(index);
    if (phonePortrait.matches) element('rotate-copy').textContent = 'Your battle is paused.';
    battleAudio.play('ui-select');
    draw();
    if (!wasInBattle) frameId = requestAnimationFrame(frame);
  }

  function hasUnfinishedRun() {
    return state.phase === 'running' || (state.phase === 'ready'
      && (state.wave > 0 || state.plots.some(plot => plot.tower)));
  }

  function leaveBattle() {
    const unfinished = hasUnfinishedRun();
    cancelAnimationFrame(frameId);
    previousTime = undefined;
    resetSupportShake();
    state = null;
    updateBattlePause();
    campaignView.openMap(unfinished ? 'Battle ended. Enter the landmark again to start a fresh run.' : '');
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    if (leaveDialog.open || screenHelp.open || phonePortrait.matches) {
      previousTime = undefined;
      return;
    }
    const dt = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, .065);
    previousTime = now;
    state.clock += dt;
    if (state.phase === 'running') advanceWave(dt);
    state.effects = state.effects.filter(effect => {
      effect.life -= dt;
      return effect.life > 0;
    });
    state.reactions = state.reactions.filter(reaction => reaction.ends > state.clock);
    draw();
  }

  for (const button of roadButtons) button.addEventListener('click', () => switchMagic(button.dataset.road));
  for (const [type, button] of Object.entries(buyButtons)) button.addEventListener('click', () => build(type));
  for (const [type, button] of Object.entries(supportButtons)) button.addEventListener('click', () => castSupport(type));
  element('upgrade').addEventListener('click', upgrade);
  element('start').addEventListener('click', startWave);
  element('close-build').addEventListener('click', () => closeBuildMenu(true));
  map.addEventListener('click', event => {
    if (event.target.closest('.plot, .result, [data-road]')) return;
    closeBuildMenu();
    const bounds = terrain.canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    let closest = Infinity;
    let road;
    for (const trail of Object.values(trails)) {
      for (const [px, py] of trail.path) {
        const distance = Math.hypot(x - px * bounds.width / battlefield.width, y - py * bounds.height / battlefield.height);
        if (distance < closest) {
          closest = distance;
          road = trail.road;
        }
      }
    }
    if (closest <= Math.max(22, bounds.width * .016)) switchMagic(road);
  });
  // Rotation changes the layout. Fullscreen needs a trusted gesture.
  document.addEventListener('click', event => {
    if (event.isTrusted && event.target.closest('.scene') && !event.target.closest('dialog')) tryBattleFullscreen();
  }, true);
  screenHelp.addEventListener('close', updateBattlePause);
  fullscreenButton.addEventListener('click', () => {
    triedFullscreen = true;
    toggleFullscreen();
  });
  element('restart').addEventListener('click', () => {
    reset();
    plotButtons[0].focus();
  });
  element('next-stage').addEventListener('click', () => campaignView.enter(stageIndex + 1));
  element('return-map').addEventListener('click', () => {
    if (hasUnfinishedRun()) {
      leaveDialog.returnValue = 'stay';
      leaveDialog.showModal();
      updateBattlePause();
    } else {
      leaveBattle();
    }
  });
  leaveDialog.addEventListener('close', () => {
    if (leaveDialog.returnValue === 'leave') {
      const active = document.activeElement;
      if (leaveDialog.contains(active)) active.blur();
      leaveBattle();
    } else updateBattlePause();
  });
  document.addEventListener('keydown', event => {
    const disclosure = event.target.closest?.('details[open]');
    if (event.key === 'Escape' && !leaveDialog.open && disclosure) {
      disclosure.open = false;
      disclosure.querySelector('summary').focus();
      return;
    }
    if (!state || leaveDialog.open || screenHelp.open || phonePortrait.matches || disclosure || event.ctrlKey || event.metaKey || event.altKey
      || state.phase === 'won' || state.phase === 'lost') return;
    if (event.key === 'Escape' && state.selected !== null) {
      closeBuildMenu(true);
      return;
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    switchMagic(event.key === 'ArrowUp' ? 'north' : 'south');
  });
  soundSettings.addEventListener('toggle', () => {
    if (soundSettings.open) fieldGuide.open = false;
  });
  fieldGuide.addEventListener('toggle', () => {
    if (fieldGuide.open) soundSettings.open = false;
  });
  phonePortrait.addEventListener('change', syncViewport);
  phoneLandscape.addEventListener('change', syncViewport);
  standalone.addEventListener('change', syncFullscreenButton);
  window.visualViewport?.addEventListener('resize', syncViewport);
  fullscreenDisplay.addEventListener('change', syncFullscreenButton);
  document.addEventListener('fullscreenchange', syncFullscreenButton);
  window.addEventListener('resize', syncViewport);
  syncFullscreenButton();
  syncViewport();
  campaignView.openMap();
})();
