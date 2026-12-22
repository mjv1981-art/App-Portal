/* ============================================================
   NEXUS DEFENSE  —  futuristic tower defense
   Built against the gamedev-skills pack:
     tower-defense : wave/economy curves verified with td_curve_check.py,
                     targeting modes, flying counter, wave preview, pacing
     game-feel     : trauma shake, shared-deadline hit-stop, tiered feedback,
                     accessibility toggles, WCAG 2.3.1 flash budget
   ============================================================ */
'use strict';

const W = 1280, H = 720, CELL = 40, COLS = W / CELL, ROWS = H / CELL;
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');

/* ------------------------------------------------------------
   Viewport: the canvas fills its box; the 1280x720 world is
   letterboxed into it with a transform. No fixed-size stage and
   no CSS scale -- that clipped the board's left edge off-screen
   at narrow widths (measured -116px at 790w, -301px at 722w).
   ------------------------------------------------------------ */
const play = document.getElementById('play');
const VIEW = { s: 1, ox: 0, oy: 0, dpr: 1, x0: 0, y0: 0, x1: 0, y1: 0 };
function resizeView() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.max(1, Math.round(play.clientWidth * dpr));
  const ch = Math.max(1, Math.round(play.clientHeight * dpr));
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  VIEW.dpr = dpr;
  VIEW.s = Math.min(cv.width / W, cv.height / H);
  VIEW.ox = (cv.width - W * VIEW.s) / 2;
  VIEW.oy = (cv.height - H * VIEW.s) / 2;
  /* the whole canvas in world units, so the letterbox bars can be painted
     as part of the scene instead of reading as dead space */
  VIEW.x0 = -VIEW.ox / VIEW.s;
  VIEW.y0 = -VIEW.oy / VIEW.s;
  VIEW.x1 = (cv.width - VIEW.ox) / VIEW.s;
  VIEW.y1 = (cv.height - VIEW.oy) / VIEW.s;
}
if (window.ResizeObserver) new ResizeObserver(resizeView).observe(play);
window.addEventListener('resize', resizeView);
window.addEventListener('orientationchange', resizeView);
resizeView();

/* ============================================================
   AUDIO
   ============================================================ */
const Snd = (() => {
  let ac = null, master = null, muted = false;
  function init() {
    if (ac) return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination);
  }
  function tone(f0, f1, dur, type, vol, delay) {
    if (!ac || muted) return;
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol == null ? .25 : vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, vol, lp, delay) {
    if (!ac || muted) return;
    const t = ac.currentTime + (delay || 0);
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp || 1200;
    const g = ac.createGain(); g.gain.value = vol == null ? .4 : vol;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }
  return {
    init, mute() { muted = !muted; return muted; },
    shot() { tone(900, 420, .05, 'square', .05); },
    missile() { tone(220, 90, .22, 'sawtooth', .10); },
    cryo() { tone(500, 1500, .22, 'sine', .09); },
    laser() { tone(1400, 1300, .06, 'sine', .03); },
    boom(s) { noise(.45 * (s || 1), .35 * (s || 1), 900); tone(140, 30, .4 * (s || 1), 'sawtooth', .20 * (s || 1)); },
    hugeBoom() { noise(1.6, .85, 700); tone(90, 18, 1.5, 'sawtooth', .5); tone(200, 40, 1.1, 'square', .25); },
    charge() { tone(80, 1400, 1.0, 'sawtooth', .16); },
    thunder(d) { noise(.8, .55, 2600, d); tone(300, 50, .5, 'sawtooth', .18, d); },
    warp() { tone(1200, 60, 1.2, 'sine', .22); tone(300, 40, 1.4, 'triangle', .16); },
    build() { tone(400, 900, .12, 'triangle', .14); },
    sell() { tone(700, 200, .16, 'triangle', .12); },
    up() { tone(500, 1200, .18, 'square', .12); },
    err() { tone(180, 110, .14, 'square', .14); },
    leak() { tone(260, 70, .5, 'sawtooth', .30); noise(.3, .3, 500); },
    waveIn() { tone(260, 520, .3, 'square', .12); tone(390, 780, .3, 'square', .08, .08); },
    over() { tone(400, 50, 2.2, 'sawtooth', .35); }
  };
})();

/* ============================================================
   GAME FEEL  —  skill: game-feel
   Trauma shake (summed sines under trauma-squared, real-time decay),
   one-owner hit-stop with a shared deadline, flash budget, tiers.
   ============================================================ */
const Feel = {
  trauma: 0, decay: 1.25,
  maxOffset: { x: 17, y: 12 }, maxRoll: 0.035,
  strength: 0.8,
  reduceFlash: false, reduceMotion: false,
  x: 0, y: 0, roll: 0, _t: 0,
  addTrauma(a) {
    if (this.reduceMotion) a *= 0.3;
    this.trauma = Math.min(1, this.trauma + Math.max(0, a));
  },
  update(realDt) {
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - this.decay * realDt);
    this._t += realDt * 30;
    const s = this.trauma * this.trauma * this.strength;
    if (s <= 0) { this.x = this.y = this.roll = 0; return; }
    this.x = this.maxOffset.x * Math.sin(this._t * 1.7) * s;
    this.y = this.maxOffset.y * Math.sin(this._t * 2.3) * s;
    this.roll = this.reduceMotion ? 0 : this.maxRoll * s * Math.sin(this._t * 1.1);
  },
  reset() { this.trauma = 0; this.x = this.y = this.roll = 0; }
};

const TimeCtl = {
  _until: 0, _prev: 1, scale: 1,
  stop(dur, slow) {
    if (Feel.reduceMotion) { dur = Math.min(dur, .06); slow = Math.max(slow, .5); }
    if (dur <= 0) return;
    if (this._until === 0) this._prev = this.scale;
    this._until = Math.max(this._until, performance.now() + dur * 1000);
    this.scale = Math.min(this.scale, Math.max(slow, 0));
  },
  update() { if (this._until > 0 && performance.now() >= this._until) this.restore(); },
  restore() { if (this._until > 0) { this.scale = this._prev; this._until = 0; } },
  reset() { this._until = 0; this._prev = 1; this.scale = 1; }
};

const Flash = {
  v: 0, color: '255,255,255', _big: [],
  fire(a, c) {
    if (c) this.color = c;
    const now = performance.now() / 1000;
    this._big = this._big.filter(t => now - t < 1);
    const large = a > 0.25;
    if (Feel.reduceFlash || (large && this._big.length >= 3)) {
      this.v = Math.max(this.v, Math.min(a, 0.16));
      return;
    }
    if (large) this._big.push(now);
    this.v = Math.max(this.v, a);
  },
  update(realDt) { if (this.v > 0) this.v = Math.max(0, this.v - realDt * 2.4); },
  reset() { this.v = 0; this._big = []; }
};

const TIERS = {
  small: { trauma: 0.14, stop: 0, parts: 3, flash: 0 },
  medium: { trauma: 0.40, stop: 0.05, parts: 9, flash: 0.18 },
  large: { trauma: 0.85, stop: 0.12, parts: 30, flash: 0.5 }
};
function feedback(tier, x, y, color, opts) {
  const T = TIERS[tier]; if (!T) return;
  opts = opts || {};
  Feel.addTrauma(T.trauma * (opts.traumaMul == null ? 1 : opts.traumaMul));
  if (T.stop) TimeCtl.stop(T.stop * (opts.stopMul == null ? 1 : opts.stopMul), tier === 'large' ? .12 : .06);
  if (T.parts && x != null) spark(x, y, T.parts, color || '#fff', opts.spd || 150, opts.size || 2.6, .55);
  if (T.flash) Flash.fire(T.flash, opts.flashColor);
}

/* ============================================================
   PATH  —  fixed lanes, arc-length parameterised
   ============================================================ */
const WP_CELLS = [
  [-1, 2], [7, 2], [7, 7], [2, 7], [2, 13], [13, 13],
  [13, 5], [20, 5], [20, 15], [27, 15], [27, 9], [29.4, 9]
];
const PATH = WP_CELLS.map(c => ({ x: c[0] * CELL + CELL / 2, y: c[1] * CELL + CELL / 2 }));
const SEG = [];
let PATH_LEN = 0;
for (let i = 0; i < PATH.length - 1; i++) {
  const a = PATH[i], b = PATH[i + 1];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  SEG.push({ a, b, len, start: PATH_LEN, nx: (b.x - a.x) / len, ny: (b.y - a.y) / len });
  PATH_LEN += len;
}
const BASE = { x: PATH[PATH.length - 1].x + 2, y: PATH[PATH.length - 1].y };

function posAt(d) {
  if (d <= 0) return { x: PATH[0].x, y: PATH[0].y, ang: 0 };
  for (const s of SEG) {
    if (d <= s.start + s.len) {
      const k = d - s.start;
      return { x: s.a.x + s.nx * k, y: s.a.y + s.ny * k, ang: Math.atan2(s.ny, s.nx) };
    }
  }
  const l = SEG[SEG.length - 1];
  return { x: l.b.x, y: l.b.y, ang: Math.atan2(l.ny, l.nx) };
}

const blocked = new Set();
(function markPath() {
  for (let d = 0; d < PATH_LEN; d += 6) {
    const p = posAt(d);
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      blocked.add(Math.floor((p.x + ox * 17) / CELL) + ',' + Math.floor((p.y + oy * 17) / CELL));
    }
  }
  for (let c = 28; c < COLS; c++) for (let r = 6; r <= 12; r++) blocked.add(c + ',' + r);
})();

/* Flyers SHADOW the ground conduit and cut its corners: they arrive sooner but
   stay over the same corridor, so towers covering the lane cover them too.
   Two earlier versions were both wrong -- a straight hop let them bypass every
   tower, and an independent circuit through open ground made the first flyer
   wave an ambush that killed a reasonable board (flyer leaks were 9-11 of 12 in
   every headless death). Corner-cutting keeps them a distinct threat without
   demanding a second defensive network nobody was told about. */
const AIR_CELLS = [
  [-1, 3], [7, 3], [4, 12], [13, 12], [16, 8], [20, 14], [27, 14], [29.3, 9]
];
const AIR_PATH = AIR_CELLS.map(c => ({ x: c[0] * CELL + CELL / 2, y: c[1] * CELL + CELL / 2 }));
const AIR_SEG = [];
let AIR_LEN = 0;
for (let i = 0; i < AIR_PATH.length - 1; i++) {
  const a = AIR_PATH[i], b = AIR_PATH[i + 1];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  AIR_SEG.push({ a: a, b: b, len: len, start: AIR_LEN, nx: (b.x - a.x) / len, ny: (b.y - a.y) / len });
  AIR_LEN += len;
}
function airAt(d) {
  if (d <= 0) return { x: AIR_PATH[0].x, y: AIR_PATH[0].y, ang: 0 };
  for (const s of AIR_SEG) {
    if (d <= s.start + s.len) {
      const k = d - s.start;
      return { x: s.a.x + s.nx * k, y: s.a.y + s.ny * k, ang: Math.atan2(s.ny, s.nx) };
    }
  }
  const l = AIR_SEG[AIR_SEG.length - 1];
  return { x: l.b.x, y: l.b.y, ang: Math.atan2(l.ny, l.nx) };
}

/* ============================================================
   DATA
   ============================================================ */
const TOWERS = {
  vulcan: {
    name: 'VULCAN', key: '1', color: '#4df3ff', glow: 'rgba(77,243,255,', air: false,
    desc: 'Rapid autocannon. Ground only, flyers ignore it.',
    cost: 70, kind: 'gun',
    tiers: [
      { dmg: 5, rate: 7.0, range: 120, bullet: 2.2 },
      { dmg: 8, rate: 9.0, range: 132, bullet: 2.6, cost: 60 },
      { dmg: 13, rate: 11.0, range: 145, bullet: 3.0, cost: 130 },
      { dmg: 21, rate: 14.0, range: 160, bullet: 3.6, cost: 280 }
    ]
  },
  missile: {
    name: 'MISSILE', key: '2', color: '#ffc24d', glow: 'rgba(255,194,77,', air: true, airBonus: 1.5,
    desc: 'Homing splash. +50% vs air, your anti-air answer.',
    cost: 130, kind: 'missile',
    tiers: [
      { dmg: 42, rate: 0.75, range: 200, splash: 62 },
      { dmg: 68, rate: 0.9, range: 215, splash: 72, cost: 110 },
      { dmg: 110, rate: 1.05, range: 235, splash: 86, cost: 240 },
      { dmg: 190, rate: 1.25, range: 260, splash: 104, cost: 480, salvo: 2 }
    ]
  },
  cryo: {
    name: 'CRYO', key: '3', color: '#8ab4ff', glow: 'rgba(138,180,255,', air: true,
    desc: 'Pulse field. Chills ground and air in range.',
    cost: 100, kind: 'cryo',
    tiers: [
      { dmg: 5, rate: 1.1, range: 130, slow: .45, slowT: 1.6 },
      { dmg: 9, rate: 1.3, range: 145, slow: .55, slowT: 1.9, cost: 90 },
      { dmg: 15, rate: 1.5, range: 162, slow: .66, slowT: 2.2, cost: 190 },
      { dmg: 26, rate: 1.8, range: 180, slow: .78, slowT: 2.6, cost: 390, freeze: true }
    ]
  },
  laser: {
    name: 'LASER', key: '4', color: '#ff3df0', glow: 'rgba(255,61,240,', air: true,
    desc: 'Beam that ramps the longer it burns. Ignores armour.',
    cost: 160, kind: 'laser',
    tiers: [
      { dps: 26, range: 150, ramp: 2.0 },
      { dps: 44, range: 165, ramp: 2.3, cost: 140 },
      { dps: 74, range: 182, ramp: 2.7, cost: 300 },
      { dps: 125, range: 205, ramp: 3.2, cost: 600, chain: true }
    ]
  }
};
const TKEYS = Object.keys(TOWERS);

const MODES = [
  { id: 'first', label: 'FIRST', hint: 'furthest along the conduit' },
  { id: 'last', label: 'LAST', hint: 'least far along' },
  { id: 'closest', label: 'NEAR', hint: 'nearest to this tower' },
  { id: 'strong', label: 'STRONG', hint: 'highest current HP' },
  { id: 'weak', label: 'WEAK', hint: 'lowest current HP' }
];

const ENEMIES = {
  drone: { name: 'Drone', hp: 30, spd: 66, bounty: 7, r: 11, armor: 0, color: '#6dff9e', counters: 'the baseline' },
  runner: { name: 'Runner', hp: 24, spd: 128, bounty: 6, r: 9, armor: 0, color: '#ffe86d', counters: 'slow single-target towers' },
  walker: { name: 'Walker', hp: 90, spd: 50, bounty: 13, r: 14, armor: 2, color: '#ff8f4d', counters: 'low-damage rapid fire' },
  flyer: { name: 'Flyer', hp: 70, spd: 100, bounty: 16, r: 12, armor: 0, color: '#4dd2ff', flying: true, counters: 'ground-only towers' },
  phase: { name: 'Phase', hp: 130, spd: 86, bounty: 22, r: 13, armor: 3, color: '#b36dff', regen: 9, counters: 'slow burst damage' },
  tank: { name: 'Tank', hp: 300, spd: 32, bounty: 34, r: 19, armor: 7, color: '#ff4d5e', counters: 'un-upgraded chip damage' },
  boss: { name: 'HIVE LORD', hp: 500, spd: 27, bounty: 300, r: 30, armor: 12, color: '#ff2b6b', boss: true, counters: 'everything' }
};

const SUPERS = {
  orbital: { name: 'ORBITAL STRIKE', key: 'Q', cd: 42, aim: true, color: '#4df3ff', desc: 'Kinetic lance from low orbit. Annihilates a zone.' },
  storm: { name: 'THUNDERSTORM', key: 'W', cd: 56, aim: false, color: '#9ad8ff', desc: 'Ionospheric cascade. Chain lightning, map-wide.' },
  singularity: { name: 'SINGULARITY', key: 'E', cd: 72, aim: true, color: '#b36dff', desc: 'Collapsing void. Drags them in, then erases them.' }
};

/* ============================================================
   WAVE + ECONOMY CURVES
   SHAPE comes from td_curve_check.py, LEVEL from playtest.
   The checker was run on the curve BELOW, i.e. with difficulty(n) == 1:
   that spec scores 0 errors, 0 warnings, pressure 0.61-0.93.
   The shipped game multiplies HP by difficulty(n) on top (1.6x, rising
   after wave 14), so the checker run does NOT describe shipped HP --
   re-run it against enemyHp() and it reports late-wave walls instead.
   That is expected: the checker models one un-upgraded reference tower at a
   constant efficiency, so it cannot represent a board whose coverage and
   upgrades compound. Use it to judge the curve's shape, never its level.
   Income growth sits BELOW HP growth because gold accumulates.
   ============================================================ */
const HP_GROWTH = 1.145;
const INCOME_GROWTH = 1.08;
const CLEAR_BASE = 65;
const NONBOSS_MUL = 1.6;
const START_GOLD = 240;
/* w6 and w8 were lowered from 1.0461 and 0.9555: they are the waves that first
   field Flyer and Phase, and both sat on a RISING step, so the hardest new type
   of the first third arrived on the shallowest breather in it. Every death a
   playtest produced -- 9 of 9, across all three presets -- landed on wave 8 or 9. */
const RHYTHM = [0.8971, 0.8859, 1.2995, 1.1327, 1.0386, 0.8300, 1.4025, 0.7400, 1.2328, 0.7646,
  1.3021, 1.4278, 1.4750, 1.6363, 1.2600, 1.5432, 1.7844, 1.3348, 1.5822, 1.0696,
  1.5031, 1.4905, 1.4815, 1.6637, 1.2017, 1.3813, 1.5426, 1.0523, 1.2129, 0.9694];

/* The wave a type first appears on is its teaching wave: the type arrives in a
   thinned field so the player can see what it does and what answers it, instead
   of meeting it inside a full wave of everything else. */
const DEBUT = { flyer: 6, phase: 8, walker: 4, tank: 11 };
const DEBUT_THIN = 0.55;
function waveComp(n, raw) {
  const g = [], R = Math.round;
  if (n % 10 === 0) {
    g.push(['boss', 1 + Math.floor(n / 20), 2.4]);
    g.push(['walker', 6 + Math.floor(n / 2), .5]);
    g.push(['tank', 1 + Math.floor(n / 8), 1.2]);
  } else {
    g.push(['drone', 5 + R(n * 0.9), Math.max(.26, .62 - n * .010)]);
    if (n >= 2) g.push(['runner', 2 + R(n * 0.6), Math.max(.20, .50 - n * .009)]);
    if (n >= 4) g.push(['walker', 2 + R(n * 0.45), Math.max(.34, .80 - n * .012)]);
    if (n >= 6) g.push(['flyer', 2 + R(n * 0.40), Math.max(.30, .70 - n * .011)]);
    if (n >= 8) g.push(['phase', 1 + R(n * 0.28), .75]);
    if (n >= 11) g.push(['tank', 1 + Math.floor(n / 7), 1.5]);
    /* thin the veterans on a debut wave so the newcomer reads clearly */
    const debut = debutType(n);
    if (debut && !raw) for (const row of g) if (row[0] !== debut) row[1] = Math.max(1, Math.round(row[1] * DEBUT_THIN));
  }
  return g;
}
function debutType(n) { for (const t in DEBUT) if (DEBUT[t] === n) return t; return null; }
/* Thinning a debut wave must cost the player THREAT, not CREDITS. Fewer enemies
   means fewer bounties, and the first version of this fix starved the economy:
   deaths stopped stacking on waves 8-9 but the clear rate fell from 10/16 to 1/8,
   dying later instead of not at all. The wave clear now refunds exactly the bounty
   the thinning removed, so a teaching wave is calmer without being poorer. */
function debutRebate(n) {
  if (!debutType(n)) return 0;
  const full = waveComp(n, true), thin = waveComp(n);
  let owed = 0;
  for (let i = 0; i < full.length; i++) {
    const missing = full[i][1] - thin[i][1];
    if (missing > 0) owed += missing * enemyBounty(full[i][0], n);
  }
  return Math.round(owed);
}
function waveHpMul(n) { return Math.pow(HP_GROWTH, n - 1) * (RHYTHM[n - 1] || RHYTHM[29]); }
function waveSpdMul(n) { return 1 + Math.min(.5, (n - 1) * .018); }
function clearBonus(n) {
  return Math.round(CLEAR_BASE * Math.pow(INCOME_GROWTH, n - 1) * DIFFICULTY_ECON) + debutRebate(n);
}
/* Difficulty level, calibrated empirically against the headless playtest
   (a near-optimal bot that never uses supers): 0/8 deaths over 30 waves,
   ending 20-76% core, damage landing on waves 6/9/14/16/17.
   The checker fixed the SHAPE of the curve; this fixes its LEVEL, because the
   checker's default efficiency 0.6 under-rates real overlapping tower coverage. */
/* Measured with a bot that places at random buildable cells next to the path and
   never fires a super -- roughly a casual player, and deliberately worse than a
   thinking one. 10-16 seeds per preset, 30 waves, no supers, measured AFTER the
   wave 8-9 hump was removed (see RHYTHM and DEBUT below -- removing it raised
   every clear rate, so OPERATOR went from 1.45 to 1.55 to keep its pressure):
     RECRUIT   10/10 cleared, median core 100
     OPERATOR  10/10 cleared, median core  65, worst 13
     VETERAN   12/16 cleared, median core  46, deaths at waves 9, 9, 17, 17

   WHAT THE HUMP FIX DID AND DID NOT DO. A/B at 16 seeds, one harness, one bot
   policy, constants pinned to 1.60/0.97, only game.js differing:
     pre-fix   12/16 cleared, deaths at 8, 9, 9, 9    median core 39
     post-fix  12/16 cleared, deaths at 9, 9, 17, 17  median core 46
   So it moved the losses off the wave-8 cliff and roughly halved how many land
   in the first third, and it did NOT improve the clear rate. An earlier note
   here claimed 10/16 -> 14/16; that was two small samples either side of a noisy
   statistic and it did not replicate. The deaths-spread result did replicate and
   is the one to trust. Losing runs now also die holding up to 141 towers rather
   than 21-26, i.e. late with a real board rather than early with nothing.
   With supers fired on cooldown every preset finishes at or near 100% core, so
   supers are the safety valve they were meant to be, not an entry fee.

   WHY VETERAN ALSO CUTS INCOME, and not just HP. Bot runs come out bimodal: one
   that keeps building never dies, and one that stalls around 21-29 towers dies at
   wave 8-9, with nothing in between. HP growth only decides which branch an
   opening falls into; past some density of coverage a board absorbs any HP the
   curve can throw. Raising DIFFICULTY_BASE alone therefore does almost nothing to
   a well-covered build -- a second bot showed a 60% HP increase moving end-core by
   about three points. Income is the lever that actually constrains coverage, so
   VETERAN trims bounty and clear bonus by 3%. It is a sharp knob: 0.86 took the
   same bot to 1/12, which is the "supers or lose" level we did not want.

   DO NOT RAISE VETERAN'S BASE TO MAKE IT HARDER. It was tried, by two harnesses
   with different bot policies, and both say the response is sharply non-linear
   in the wrong direction. Mine, 12 seeds each, econ 0.97 fixed:
     1.60  12/16 cleared, median core 46
     1.70   5/12 cleared, median core  0
     1.75   3/12 cleared, median core  0
   A second harness, different bot policy, got 12/16, 8/16, 5/16 over the same
   range. Two independent collapses in the same direction.
   Raising the base
   does not ask more of a good player in the late game -- a covered board absorbs
   HP, as above -- it recruits more openings into the early-failure branch, so the
   typical run stops merely losing and starts losing badly. OPERATOR for contrast,
   12 seeds: 1.45 -> 12/12 median 86, 1.50 -> 12/12 median 79, 1.55 -> median 65.
   The shipped ladder in end-core terms is 100 / 65 / 46, and the rung from
   OPERATOR to VETERAN is carried by the econ trim and the deaths, not by the 3%
   of base between them. If VETERAN needs to be harder, it needs something that
   constrains coverage, not a bigger number here.

   CAUTION ON THAT WORD "SATURATED". Both bots that produced these numbers stop at
   exactly 154 towers, and it is tempting to call that a full board. It is not.
   The grid is 32x18 = 576, of which 101 are conduit or base, leaving 475 cells a
   player may build on -- placeTower rejects only out-of-bounds, blocked, occupied
   and unaffordable, and imposes NO adjacency rule. 154 is the count of buildable
   cells that touch the conduit, which is how both bots build their candidate list
   and therefore where both stop. Two harnesses agreeing on 154 is one shared
   assumption measured twice, not independent confirmation. A human can build on
   all 475, so the plateau these numbers describe is the bots' and not the game's,
   and no tuning decision should assume a 154 ceiling.

   BUT THE FILTER IS NOT A FLAW -- IT IS MOST OF WHY THE BOTS CAN PLAY. Measured
   at 1.60/0.97, same 8 seeds, natural prep, only the candidate set differing:
     candidates = the 154 path-adjacent cells   5/8 cleared, deaths at 9,9,9
     candidates = all 475 buildable cells       0/8 cleared, deaths at 4,5,7,9,9,9,9,17
   Removing it loses every run, three of them at waves 4-7 holding 3, 5 and 11
   towers, because early credits go to cells that cannot reach the conduit at all.
   One run built 132 towers and still died at wave 17 -- more towers than most
   winning boards hold, and perhaps 40 of them defences.

   THAT IS THE SHARPEST LEVER MEASUREMENT IN THIS FILE. Placement quality alone,
   same spend and every other variable fixed, is 5/8 versus 0/8. Nothing done to
   DIFFICULTY_BASE across 1.60 to 1.85 moved the outcome nearly that far. So when
   the note above says a real Hard mode needs to constrain COVERAGE rather than
   inflate HP, this is the evidence: coverage dominates the difficulty constant.
   It also bounds what any of these bot numbers say about a person. A player
   places deliberately and will not put a Vulcan in an empty corner, so a human
   sits above the filtered bot on placement and below it on tower count, and
   those do not cancel in a knowable direction. */
const PRESETS = {
  recruit:  { label: 'RECRUIT',  base: 1.25, econ: 1.00, blurb: 'Room to learn the board. Supers optional.' },
  operator: { label: 'OPERATOR', base: 1.55, econ: 1.00, blurb: 'Real pressure. Supers turn bad waves around.' },
  veteran:  { label: 'VETERAN',  base: 1.60, econ: 0.97, blurb: 'Thin credits. A shaky opening will not recover.' }
};
let DIFFICULTY_BASE = PRESETS.operator.base;
let DIFFICULTY_ECON = PRESETS.operator.econ;
let DIFFICULTY_ID = 'operator';
const DIFFICULTY_LATE = 0.6;    // extra ramp from wave 15 on
const DIFFICULTY_EARLY = 0.62;  // waves 1-8 start here and ease up to full
const EARLY_WAVES = 7;
/* A second bot that places towers at random buildable cells next to the path,
   instead of on the chokepoints, collapsed at wave 5 in 4 of 5 seeds -- before
   flyers, before anything the player has to read. That is a learning-curve
   failure, not a difficulty one, so the first eight waves ease in rather than
   the whole curve coming down: waves 9+ are untouched, where a reasonable
   board already holds. */
function difficulty(n) {
  const ease = DIFFICULTY_EARLY + (1 - DIFFICULTY_EARLY) * Math.min(1, (n - 1) / EARLY_WAVES);
  return DIFFICULTY_BASE * ease * (1 + Math.max(0, n - 14) / 16 * DIFFICULTY_LATE);
}
function enemyHp(type, n) {
  const d = ENEMIES[type];
  return Math.max(1, Math.round(d.hp * waveHpMul(n) * difficulty(n) * (d.boss ? 1 : NONBOSS_MUL)));
}
function enemyBounty(type, n) {
  return Math.max(1, Math.round(ENEMIES[type].bounty * Math.pow(INCOME_GROWTH, n - 1) * DIFFICULTY_ECON));
}
/* PREP_TIME is DECISION time, not economic time. There is no interest and
   bounties come only from kills, so idle prep funds nothing -- a bot given back
   20s per wave for 30 waves (600s) finished with the same clear rate, the same
   seeds dying on the same wave, and 22-24 towers against 21-22. It buys the
   player room to re-target and reposition, not room to afford more defence. */
function earlyBonus() { return Math.round(G.prep * 5 + G.wave * 2); }

/* ============================================================
   STATE
   ============================================================ */
const PREP_TIME = 20;
const G = {
  money: START_GOLD, hp: 100, maxHp: 100, wave: 0, maxWave: 30,
  enemies: [], towers: [], bullets: [], parts: [], fx: [], floats: [],
  spawnQ: [], spawnClock: 0, waveActive: false, between: true, prep: PREP_TIME,
  build: null, selected: null, armed: null, speed: 1,
  over: false, won: false, paused: false, started: false,
  t: 0, kills: 0, leaks: 0, cdTimers: { orbital: 0, storm: 0, singularity: 0 },
  mouse: { x: -99, y: -99, over: false }, stormDark: 0
};

/* ============================================================
   HELPERS
   ============================================================ */
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1900);
}
function float(x, y, txt, color) { G.floats.push({ x, y, txt, color, life: 1.1, max: 1.1 }); }
function spark(x, y, n, color, spd, size, life) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.3 + Math.random()) * (spd || 90);
    G.parts.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color,
      life: (life || .5) * (.6 + Math.random() * .8), max: (life || .5),
      size: (size || 2) * (.5 + Math.random()), drag: 2.4
    });
  }
}
function ring(x, y, r0, r1, color, life, width) {
  G.fx.push({ kind: 'ring', x, y, r0, r1, color, life, max: life, width: width || 3 });
}
function hexRGB(hex) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
}
function hexA(hex, a) { return hex[0] !== '#' ? 'rgba(255,255,255,' + a + ')' : 'rgba(' + hexRGB(hex) + ',' + a + ')'; }
function easeOut(k) { return 1 - Math.pow(1 - Math.min(1, k), 3); }

/* ============================================================
   WAVES
   ============================================================ */
function startWave(early) {
  if (G.waveActive || G.over) return;
  if (early && G.prep > 0) {
    const bonus = earlyBonus();
    G.money += bonus;
    float(BASE.x - 70, BASE.y - 52, '+' + bonus + ' EARLY CALL', '#ffc24d');
  }
  G.wave++;
  G.waveActive = true; G.between = false; G.prep = 0;
  const groups = waveComp(G.wave);
  G.spawnQ = [];
  for (const grp of groups) {
    const type = grp[0], count = grp[1], gap = grp[2];
    for (let i = 0; i < count; i++) G.spawnQ.push({ t: 0.6 + i * gap, type: type });
  }
  G.spawnQ.sort((a, b) => a.t - b.t);
  G.spawnClock = 0;
  Snd.waveIn();
  toast('WAVE ' + G.wave + ' INBOUND' + (G.wave % 10 === 0 ? ' // HIVE LORD' : ''));
  if (G.wave % 10 === 0) feedback('medium', null, null, null, { flashColor: '255,43,107' });
  updateHUD();
}

/* ============================================================
   ENEMIES
   ============================================================ */
function spawnEnemy(type, waveNo) {
  const d = ENEMIES[type];
  const n = waveNo == null ? Math.max(1, G.wave) : waveNo;
  const hp = enemyHp(type, n);
  const e = {
    type: type, d: d, x: PATH[0].x, y: PATH[0].y, dist: -Math.random() * 30, ang: 0,
    hp: hp, maxHp: hp, spd: d.spd * waveSpdMul(n), slow: 0, slowT: 0, frozen: 0,
    r: d.r, armor: d.armor, bounty: enemyBounty(type, n), flying: !!d.flying,
    hit: 0, pull: { x: 0, y: 0 }, grabbed: false, wob: Math.random() * 6.28,
    bob: Math.random() * 6.28, dead: false
  };
  if (e.flying) { e.x = AIR_PATH[0].x; e.y = AIR_PATH[0].y; }
  G.enemies.push(e);
}

function damage(e, amt, opt) {
  if (e.dead) return 0;
  opt = opt || {};
  let a = amt;
  if (!opt.pierce) a = Math.max(1, a - e.armor);
  e.hp -= a; e.hit = 1;
  if (e.hp <= 0) killEnemy(e, opt.silent);
  return a;
}
function killEnemy(e, silent) {
  if (e.dead) return;
  e.dead = true; G.kills++;
  G.money += e.bounty;
  float(e.x, e.y - 10, '+' + e.bounty, '#ffc24d');
  if (e.d.boss) {
    feedback('large', e.x, e.y, e.d.color, { spd: 300, size: 4.5, flashColor: '255,43,107' });
    ring(e.x, e.y, 10, 190, '255,43,107', .7, 6);
    Snd.boom(1.6);
  } else {
    feedback('small', e.x, e.y, e.d.color, { spd: 130, size: 2.4 });
    if (!silent) Snd.boom(.35);
  }
  updateHUD();
}

function leakCost(e) {
  if (e.d.boss) return 30;
  const scaled = e.maxHp / (NONBOSS_MUL * waveHpMul(Math.max(1, G.wave)));
  return Math.max(2, Math.min(18, Math.round(scaled / 14)));
}

function updateEnemies(dt) {
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.dead) { G.enemies.splice(i, 1); continue; }
    e.hit = Math.max(0, e.hit - dt * 5);
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slow = 0; }
    if (e.frozen > 0) e.frozen -= dt;
    if (e.d.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.d.regen * dt);

    let sp = e.spd * (1 - e.slow);
    if (e.frozen > 0) sp = 0;
    e.dist += sp * dt;

    if (e.flying) {
      const p = airAt(e.dist);
      e.bob += dt * 7;
      e.x = p.x + (e.pull.x || 0);
      e.y = p.y + Math.sin(e.bob) * 9 + (e.pull.y || 0);
      e.ang = p.ang;
    } else {
      const p = posAt(e.dist);
      e.x = p.x + (e.pull.x || 0);
      e.y = p.y + (e.pull.y || 0);
      e.ang = p.ang;
    }
    e.wob += dt * 6;
    if (!e.grabbed) { const k = Math.pow(.06, dt); e.pull.x *= k; e.pull.y *= k; }
    e.grabbed = false;

    const goal = e.flying ? AIR_LEN : PATH_LEN;
    if (e.dist >= goal) {
      const cost = leakCost(e);
      G.hp -= cost; G.leaks++;
      e.dead = true;
      feedback('medium', BASE.x, BASE.y, '#ff4d5e', { spd: 170, size: 3, flashColor: '255,77,94' });
      Snd.leak();
      float(BASE.x, BASE.y - 30, '-' + cost, '#ff4d5e');
      G.enemies.splice(i, 1);
      if (G.hp <= 0) { G.hp = 0; gameOver(false); }
      updateHUD();
    }
  }
}

/* ============================================================
   TOWERS
   ============================================================ */
function towerStats(t) { return TOWERS[t.type].tiers[t.lvl]; }
function towerRange(t) { return towerStats(t).range; }
function upgradeCost(t) {
  const tiers = TOWERS[t.type].tiers;
  return t.lvl + 1 < tiers.length ? tiers[t.lvl + 1].cost : null;
}
function towerValue(t) {
  let v = TOWERS[t.type].cost;
  for (let i = 1; i <= t.lvl; i++) v += TOWERS[t.type].tiers[i].cost;
  return v;
}

function placeTower(type, c, r) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) { Snd.err(); return false; }
  if (blocked.has(c + ',' + r)) { Snd.err(); toast('BLOCKED // CONDUIT'); return false; }
  if (G.towers.some(t => t.c === c && t.r === r)) { Snd.err(); toast('TILE OCCUPIED'); return false; }
  const cost = TOWERS[type].cost;
  if (G.money < cost) { Snd.err(); toast('INSUFFICIENT CREDITS'); return false; }
  G.money -= cost;
  const t = {
    type: type, c: c, r: r, x: c * CELL + CELL / 2, y: r * CELL + CELL / 2, lvl: 0, mode: 'first',
    cool: 0, ang: -Math.PI / 2, target: null, chain: null, beamT: 0, recoil: 0, spin: 0, pulse: 0, built: 0
  };
  G.towers.push(t);
  G.selected = t;
  G.fx.push({ kind: 'ring', x: t.x, y: t.y, r0: 4, r1: towerRange(t), color: hexRGB(TOWERS[type].color), life: .5, max: .5, width: 2 });
  feedback('small', t.x, t.y, TOWERS[type].color, { spd: 90, size: 2 });
  Snd.build(); updateHUD();
  return true;
}
function sellTower(t) {
  const refund = Math.floor(towerValue(t) * .65);
  G.money += refund;
  G.towers.splice(G.towers.indexOf(t), 1);
  if (G.selected === t) G.selected = null;
  feedback('small', t.x, t.y, '#ff4d5e', { spd: 110 });
  float(t.x, t.y - 12, '+' + refund, '#6dff9e');
  Snd.sell(); updateHUD();
}
function upgradeTower(t) {
  const c = upgradeCost(t);
  if (c == null) { Snd.err(); return; }
  if (G.money < c) { Snd.err(); toast('INSUFFICIENT CREDITS'); return; }
  G.money -= c; t.lvl++; t.pulse = 1;
  G.fx.push({ kind: 'ring', x: t.x, y: t.y, r0: 4, r1: towerRange(t), color: hexRGB(TOWERS[t.type].color), life: .55, max: .55, width: 3 });
  feedback('small', t.x, t.y, TOWERS[t.type].color, { spd: 130, size: 2.6 });
  Snd.up(); updateHUD();
}

function findTarget(t, range) {
  const canAir = TOWERS[t.type].air;
  let best = null, bestKey = null;
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.flying && !canAir) continue;
    const dx = e.x - t.x, dy = e.y - t.y, d2 = dx * dx + dy * dy;
    const rr = range + e.r;
    if (d2 > rr * rr) continue;
    let key;
    switch (t.mode) {
      case 'last': key = -e.dist; break;
      case 'closest': key = -d2; break;
      case 'strong': key = e.hp; break;
      case 'weak': key = -e.hp; break;
      default: key = e.dist;
    }
    if (bestKey === null || key > bestKey) { bestKey = key; best = e; }
  }
  return best;
}
function stillValid(t, st) {
  const e = t.target;
  if (!e || e.dead) return false;
  if (e.flying && !TOWERS[t.type].air) return false;
  if (t.mode !== 'first') return false;   // other modes re-acquire every tick
  return Math.hypot(e.x - t.x, e.y - t.y) <= st.range + e.r;
}

function updateTowers(dt) {
  for (const t of G.towers) {
    const st = towerStats(t), def = TOWERS[t.type];
    t.built = Math.min(1, t.built + dt * 3);
    t.recoil = Math.max(0, t.recoil - dt * 6);
    t.pulse = Math.max(0, t.pulse - dt * 2);
    t.spin += dt * (t.type === 'cryo' ? 1.2 : .5);

    if (def.kind === 'cryo') {
      t.cool -= dt;
      if (t.cool <= 0) {
        const hits = G.enemies.filter(e => !e.dead && Math.hypot(e.x - t.x, e.y - t.y) <= st.range);
        if (hits.length) {
          t.cool = 1 / st.rate; t.recoil = 1;
          G.fx.push({ kind: 'cryoPulse', x: t.x, y: t.y, r: st.range, life: .45, max: .45 });
          for (const e of hits) {
            damage(e, st.dmg, { silent: true });
            e.slow = Math.max(e.slow, st.slow); e.slowT = Math.max(e.slowT, st.slowT);
            if (st.freeze && Math.random() < .25) e.frozen = Math.max(e.frozen, .8);
            spark(e.x, e.y, 3, '#8ab4ff', 50, 1.6, .4);
          }
          Snd.cryo();
        }
      }
      continue;
    }

    const tgt = stillValid(t, st) ? t.target : findTarget(t, st.range);
    t.target = tgt;
    if (tgt) {
      const want = Math.atan2(tgt.y - t.y, tgt.x - t.x);
      let d = want - t.ang;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      t.ang += d * Math.min(1, dt * 14);
    }

    if (def.kind === 'laser') {
      if (tgt) {
        t.beamT = Math.min(4, t.beamT + dt);
        const mult = 1 + (t.beamT * st.ramp) * .35;
        damage(tgt, st.dps * mult * dt, { pierce: true, silent: true });
        if (Math.random() < dt * 18) spark(tgt.x, tgt.y, 1, def.color, 70, 2, .35);
        if (Math.random() < dt * 8) Snd.laser();
        if (st.chain) {
          const near = G.enemies.filter(e => e !== tgt && !e.dead && (!e.flying || def.air) &&
            Math.hypot(e.x - tgt.x, e.y - tgt.y) < 90).slice(0, 2);
          t.chain = near;
          for (const e of near) damage(e, st.dps * mult * .5 * dt, { pierce: true, silent: true });
        }
      } else { t.beamT = Math.max(0, t.beamT - dt * 2); t.chain = null; }
      continue;
    }

    t.cool -= dt;
    if (tgt && t.cool <= 0) {
      t.cool = 1 / st.rate; t.recoil = 1;
      const n = st.salvo || 1;
      for (let i = 0; i < n; i++) fire(t, st, def, tgt, i);
    }
  }
}

function fire(t, st, def, tgt, idx) {
  const off = (idx ? (idx % 2 ? 7 : -7) : 0);
  const px = t.x + Math.cos(t.ang) * 18 - Math.sin(t.ang) * off;
  const py = t.y + Math.sin(t.ang) * 18 + Math.cos(t.ang) * off;
  if (def.kind === 'gun') {
    const spread = (Math.random() - .5) * .07;
    G.bullets.push({
      kind: 'gun', x: px, y: py, vx: Math.cos(t.ang + spread) * 760, vy: Math.sin(t.ang + spread) * 760,
      dmg: st.dmg, life: .9, color: def.color, size: st.bullet, air: def.air
    });
    spark(px, py, 2, '#ffffff', 60, 1.5, .18);
    Snd.shot();
  } else if (def.kind === 'missile') {
    G.bullets.push({
      kind: 'missile', x: px, y: py, vx: Math.cos(t.ang) * 150, vy: Math.sin(t.ang) * 150,
      dmg: st.dmg, splash: st.splash, life: 3, target: tgt, color: def.color, trail: 0,
      air: def.air, airBonus: def.airBonus || 1
    });
    spark(px, py, 5, '#ffd98f', 70, 2, .3);
    Snd.missile();
  }
}

function findNearest(x, y, maxD, allowAir) {
  let best = null, bd = maxD * maxD;
  for (const e of G.enemies) {
    if (e.dead || (e.flying && !allowAir)) continue;
    const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function updateBullets(dt) {
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.life -= dt;
    if (b.life <= 0) { G.bullets.splice(i, 1); continue; }
    if (b.kind === 'missile') {
      if (b.target && b.target.dead) b.target = findNearest(b.x, b.y, 260, b.air);
      if (b.target) {
        const want = Math.atan2(b.target.y - b.y, b.target.x - b.x);
        let cur = Math.atan2(b.vy, b.vx), d = want - cur;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        cur += d * Math.min(1, dt * 7);
        const sp = Math.min(520, Math.hypot(b.vx, b.vy) + 620 * dt);
        b.vx = Math.cos(cur) * sp; b.vy = Math.sin(cur) * sp;
      }
      b.trail += dt;
      if (b.trail > .015) {
        b.trail = 0;
        G.parts.push({ x: b.x, y: b.y, vx: (Math.random() - .5) * 20, vy: (Math.random() - .5) * 20, color: '#ff9a3c', life: .35, max: .35, size: 2.6, drag: 3 });
      }
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40) { G.bullets.splice(i, 1); continue; }

    for (const e of G.enemies) {
      if (e.dead || (e.flying && !b.air)) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + (b.kind === 'missile' ? 7 : 3)) {
        if (b.kind === 'missile') explode(b.x, b.y, b.splash, b.dmg * (e.flying ? b.airBonus : 1), '#ffb24d');
        else { damage(e, b.dmg, { silent: true }); spark(b.x, b.y, 3, b.color, 90, 1.8, .25); }
        G.bullets.splice(i, 1);
        break;
      }
    }
  }
}

function explode(x, y, radius, dmg, color, opt) {
  opt = opt || {};
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < radius + e.r) {
      const f = 1 - Math.max(0, d - e.r) / radius;
      damage(e, dmg * Math.max(.35, f), { silent: true, pierce: opt.pierce });
    }
  }
  G.fx.push({ kind: 'boom', x: x, y: y, r: radius, life: .5, max: .5, color: color });
  ring(x, y, 6, radius * 1.15, hexRGB(color), .4, 3);
  if (opt.quiet) {
    spark(x, y, Math.min(40, radius / 3), color, radius * 2.2, 3, .55);
  } else {
    feedback(radius > 140 ? 'medium' : 'small', x, y, color, { spd: radius * 2.2, size: 3 });
    Snd.boom(radius / 80);
  }
}

/* ============================================================
   SUPER WEAPONS
   ============================================================ */
function canFire(id) { return G.cdTimers[id] <= 0 && !G.over && G.started; }

function armSuper(id) {
  if (!canFire(id)) { Snd.err(); return; }
  if (SUPERS[id].aim) {
    G.armed = (G.armed === id) ? null : id;
    G.build = null;
    if (G.armed) toast('SELECT TARGET ZONE // ' + SUPERS[id].name);
  } else fireSuper(id);
  updateHUD();
}

function fireSuper(id, x, y) {
  if (!canFire(id)) { Snd.err(); return; }
  G.cdTimers[id] = SUPERS[id].cd;
  G.armed = null;
  if (id === 'orbital') {
    G.fx.push({ kind: 'orbital', x: x, y: y, t: 0, life: 3.1, max: 3.1, fired: false, shocks: 0, aftershock: 0 });
    Snd.charge(); toast('>> ORBITAL LANCE // TARGET LOCKED <<');
  } else if (id === 'storm') {
    G.fx.push({ kind: 'storm', t: 0, life: 6.0, max: 6.0, next: .25, count: 0, finale: false });
    toast('>> IONOSPHERIC CASCADE ONLINE <<'); Snd.thunder(0);
  } else if (id === 'singularity') {
    G.fx.push({ kind: 'singularity', x: x, y: y, t: 0, life: 6.4, max: 6.4, collapsed: false });
    Snd.warp(); toast('>> VOID APERTURE OPENING <<');
  }
  updateHUD();
}

function updateSupers(dt, realDt) {
  for (const k in G.cdTimers) if (G.cdTimers[k] > 0) G.cdTimers[k] = Math.max(0, G.cdTimers[k] - realDt);

  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i];
    f.t = (f.t || 0) + dt;
    f.life -= dt;

    if (f.kind === 'orbital') {
      if (f.t < 1.5) {
        if (Math.random() < dt * 30) {
          const a = Math.random() * 6.28, r = 150 + Math.random() * 120;
          G.parts.push({ x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r, vx: -Math.cos(a) * 260, vy: -Math.sin(a) * 260, color: '#4df3ff', life: .5, max: .5, size: 2.4, drag: .4 });
        }
        Feel.addTrauma(dt * 0.5 * (f.t / 1.5));
      } else if (!f.fired) {
        f.fired = true;
        feedback('large', f.x, f.y, '#aef3ff', { spd: 620, size: 4.5, flashColor: '220,250,255' });
        TimeCtl.stop(.38, .30);
        Snd.hugeBoom();
        explode(f.x, f.y, 110, 1500, '#ffffff', { pierce: true, quiet: true });
        explode(f.x, f.y, 200, 760, '#4df3ff', { pierce: true, quiet: true });
        explode(f.x, f.y, 300, 320, '#4df3ff', { pierce: true, quiet: true });
        for (let k = 0; k < 4; k++) ring(f.x, f.y, 10, 170 + k * 120, '77,243,255', .9 + k * .18, 7 - k);
        ring(f.x, f.y, 6, 420, '255,255,255', .55, 10);
        spark(f.x, f.y, 150, '#aef3ff', 620, 4.5, 1.1);
      } else {
        f.aftershock += dt;
        if (f.shocks < 5 && f.aftershock > .14) {
          f.aftershock = 0; f.shocks++;
          Feel.addTrauma(.22); Snd.boom(1.0);
        }
        if (Math.random() < dt * 14) {
          const a = Math.random() * 6.28, r = Math.random() * 230;
          G.parts.push({ x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r, vx: (Math.random() - .5) * 60, vy: -80 - Math.random() * 120, color: Math.random() < .5 ? '#4df3ff' : '#ffffff', life: .9, max: .9, size: 3, drag: 1 });
        }
      }
    }

    else if (f.kind === 'storm') {
      G.stormDark = Math.min(1, Math.max(0, Math.min(f.t / .6, f.life / .9)));
      f.next -= dt;
      if (f.next <= 0 && f.life > 1.1) {
        f.next = .1 + Math.random() * .08;
        f.count++;
        const alive = G.enemies.filter(e => !e.dead);
        let tx, ty;
        if (alive.length) {
          const g = alive[Math.floor(Math.random() * alive.length)];
          tx = g.x; ty = g.y;
        } else { tx = 120 + Math.random() * (W - 240); ty = 120 + Math.random() * (H - 240); }
        strike(tx, ty, 260, 95);
        Feel.addTrauma(.17);
        if (f.count % 4 === 0) Flash.fire(.26, '180,225,255');
        if (f.count % 3 === 0) Snd.thunder(0);
      }
      if (f.life <= 1.05 && !f.finale) {
        f.finale = true;
        feedback('large', null, null, null, { flashColor: '220,240,255' });
        TimeCtl.stop(.34, .32);
        Snd.hugeBoom(); Snd.thunder(.05); Snd.thunder(.22);
        const all = G.enemies.filter(e => !e.dead);
        for (const e of all) strike(e.x, e.y, 650, 140, true);
        for (let k = 0; k < 10; k++) strike(80 + Math.random() * (W - 160), 100 + Math.random() * (H - 180), 320, 120, true);
        ring(W / 2, H / 2, 10, 900, '154,216,255', 1.0, 8);
      }
    }

    else if (f.kind === 'singularity') {
      const p = f.t;
      if (p < 4.6) {
        const pullR = 330;
        const grab = Math.min(1, p / .7) * (p > 4.2 ? Math.max(0, (4.6 - p) / .4) : 1);
        for (const e of G.enemies) {
          if (e.dead) continue;
          let base;
          base = e.flying ? airAt(e.dist) : posAt(e.dist);
          const dx = f.x - base.x, dy = f.y - base.y, d = Math.hypot(dx, dy) || 1;
          if (d < pullR) {
            const k = Math.min(1, Math.pow(1 - d / pullR, .6) * 1.35) * grab;
            const orbit = 26 * (1 - k), sw = Math.atan2(-dy, -dx) + p * 3.4;
            const tx = dx * k * .94 + Math.cos(sw) * orbit;
            const ty = dy * k * .94 + Math.sin(sw) * orbit;
            const lerp = Math.min(1, dt * 5);
            e.pull.x += (tx - e.pull.x) * lerp;
            e.pull.y += (ty - e.pull.y) * lerp;
            e.grabbed = true;
            e.slow = Math.max(e.slow, .75); e.slowT = Math.max(e.slowT, .25);
            damage(e, 105 * dt * (1 - d / pullR + .35), { pierce: true, silent: true });
            if (Math.random() < dt * 10) spark(e.x, e.y, 1, '#d6a8ff', 40, 2, .3);
          }
        }
        if (Math.random() < dt * 55) {
          const a = Math.random() * 6.28, r = 170 + Math.random() * 170;
          G.parts.push({
            x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r,
            vx: -Math.cos(a) * 300 - Math.sin(a) * 200, vy: -Math.sin(a) * 300 + Math.cos(a) * 200,
            color: Math.random() < .5 ? '#b36dff' : '#e0b3ff', life: .6, max: .6, size: 2.6, drag: .2
          });
        }
        Feel.addTrauma(dt * .22);
      } else if (!f.collapsed) {
        f.collapsed = true;
        feedback('large', f.x, f.y, '#d6a8ff', { spd: 680, size: 4.5, flashColor: '220,180,255' });
        TimeCtl.stop(.4, .26);
        Snd.hugeBoom();
        explode(f.x, f.y, 150, 2600, '#ffffff', { pierce: true, quiet: true });
        explode(f.x, f.y, 280, 1200, '#b36dff', { pierce: true, quiet: true });
        for (let k = 0; k < 5; k++) ring(f.x, f.y, 8, 150 + k * 110, '179,109,255', .9 + k * .15, 8 - k);
        ring(f.x, f.y, 4, 520, '255,255,255', .6, 12);
        spark(f.x, f.y, 170, '#d6a8ff', 680, 4.5, 1.2);
      }
    }
  }

  for (let i = G.fx.length - 1; i >= 0; i--) if (G.fx[i].life <= 0) G.fx.splice(i, 1);
  if (!G.fx.some(f => f.kind === 'storm')) G.stormDark = Math.max(0, G.stormDark - dt * 2);
}

function strike(x, y, dmg, radius, big) {
  const pts = [];
  const cx = x + (Math.random() - .5) * 160;
  pts.push({ x: cx, y: -20 });
  const steps = 9;
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    pts.push({ x: cx + (x - cx) * k + (Math.random() - .5) * 52 * (1 - k) * 2, y: -20 + (y + 20) * k + (Math.random() - .5) * 18 });
  }
  pts.push({ x: x, y: y });
  G.fx.push({ kind: 'bolt', pts: pts, life: big ? .45 : .28, max: big ? .45 : .28, w: big ? 6 : 3 });
  explode(x, y, radius, dmg, '#9ad8ff', { pierce: true, quiet: true });
  spark(x, y, big ? 40 : 14, '#dff0ff', big ? 300 : 160, 3, .55);
}

/* ============================================================
   RENDER
   ============================================================ */
/* Paints the full canvas, bars included: the board's ambience continues past
   the play field and a lit edge marks where the field actually stops. */
function drawSurround() {
  const x0 = VIEW.x0, y0 = VIEW.y0, x1 = VIEW.x1, y1 = VIEW.y1;
  const vw = x1 - x0, vh = y1 - y0;
  if (vw <= 0 || vh <= 0) return;
  ctx.save();
  ctx.fillStyle = '#04080f';
  ctx.fillRect(x0, y0, vw, vh);
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.max(vw, vh) * .8);
  g.addColorStop(0, 'rgba(18,46,82,.5)');
  g.addColorStop(1, 'rgba(2,5,11,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, vw, vh);
  /* grid continues out of the field, fainter, so the bars belong to the board */
  ctx.strokeStyle = 'rgba(77,243,255,.028)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const c0 = Math.floor(x0 / CELL), c1 = Math.ceil(x1 / CELL);
  const r0 = Math.floor(y0 / CELL), r1 = Math.ceil(y1 / CELL);
  for (let c = c0; c <= c1; c++) { ctx.moveTo(c * CELL + .5, y0); ctx.lineTo(c * CELL + .5, y1); }
  for (let r = r0; r <= r1; r++) { ctx.moveTo(x0, r * CELL + .5); ctx.lineTo(x1, r * CELL + .5); }
  ctx.stroke();
  ctx.restore();
}

function drawBoardEdge() {
  ctx.save();
  ctx.strokeStyle = 'rgba(77,243,255,.26)';
  ctx.lineWidth = 2;
  ctx.shadowBlur = 14; ctx.shadowColor = 'rgba(77,243,255,.5)';
  ctx.strokeRect(1, 1, W - 2, H - 2);
  ctx.restore();
}

function drawBackground() {
  ctx.fillStyle = '#050a14'; ctx.fillRect(-60, -60, W + 120, H + 120);
  const g1 = ctx.createRadialGradient(240, 120, 0, 240, 120, 520);
  g1.addColorStop(0, 'rgba(30,80,140,.18)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(1050, 620, 0, 1050, 620, 520);
  g2.addColorStop(0, 'rgba(110,40,140,.16)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(77,243,255,.055)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c <= COLS; c++) { ctx.moveTo(c * CELL + .5, 0); ctx.lineTo(c * CELL + .5, H); }
  for (let r = 0; r <= ROWS; r++) { ctx.moveTo(0, r * CELL + .5); ctx.lineTo(W, r * CELL + .5); }
  ctx.stroke();
}

function drawPath() {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const trace = function () {
    ctx.beginPath(); ctx.moveTo(PATH[0].x, PATH[0].y);
    for (let i = 1; i < PATH.length; i++) ctx.lineTo(PATH[i].x, PATH[i].y);
  };
  trace(); ctx.strokeStyle = 'rgba(77,243,255,.07)'; ctx.lineWidth = 46; ctx.stroke();
  trace(); ctx.strokeStyle = 'rgba(10,22,40,.95)'; ctx.lineWidth = 36; ctx.stroke();
  trace(); ctx.strokeStyle = 'rgba(77,243,255,.30)'; ctx.lineWidth = 36; ctx.stroke();
  trace(); ctx.shadowBlur = 16; ctx.shadowColor = 'rgba(77,243,255,.9)';
  ctx.strokeStyle = 'rgba(140,250,255,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.shadowBlur = 0;
  trace(); ctx.setLineDash([16, 30]); ctx.lineDashOffset = -(G.t * 90) % 46;
  ctx.strokeStyle = 'rgba(180,255,255,.55)'; ctx.lineWidth = 4; ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  /* AIR CORRIDOR. Flyers take their own route, so it has to be legible before
     wave 6 or the first flyer wave is an ambush: a bot building only along the
     ground path collapsed there. Brightens while flyers are inbound or alive. */
  const airHot = G.enemies.some(e => e.flying) ||
    (G.between && G.wave + 1 <= G.maxWave && waveComp(G.wave + 1).some(g => ENEMIES[g[0]].flying));
  const pulse = airHot ? (.38 + Math.sin(G.t * 4.2) * .17) : .22;
  ctx.save();
  const airTrace = function () {
    ctx.beginPath(); ctx.moveTo(AIR_PATH[0].x, AIR_PATH[0].y);
    for (let i = 1; i < AIR_PATH.length; i++) ctx.lineTo(AIR_PATH[i].x, AIR_PATH[i].y);
  };
  airTrace();
  ctx.strokeStyle = 'rgba(77,210,255,' + (pulse * .22).toFixed(3) + ')';
  ctx.lineWidth = 20; ctx.lineJoin = 'round'; ctx.stroke();
  airTrace();
  ctx.setLineDash([10, 12]); ctx.lineDashOffset = -(G.t * 70) % 22;
  ctx.strokeStyle = 'rgba(120,225,255,' + pulse.toFixed(3) + ')';
  ctx.lineWidth = 2.5;
  if (airHot) { ctx.shadowBlur = 10; ctx.shadowColor = 'rgba(77,210,255,.8)'; }
  ctx.stroke();
  ctx.setLineDash([]); ctx.shadowBlur = 0;
  /* direction chevrons, so the route reads as a route and not as decoration */
  for (let i = 0; i < AIR_SEG.length; i++) {
    const sg = AIR_SEG[i];
    const steps = Math.max(1, Math.floor(sg.len / 150));
    for (let k = 0; k < steps; k++) {
      const f = (k + .5) / steps;
      const x = sg.a.x + (sg.b.x - sg.a.x) * f, y = sg.a.y + (sg.b.y - sg.a.y) * f;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(sg.ny, sg.nx));
      ctx.strokeStyle = 'rgba(140,235,255,' + (pulse * .9).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(4, 0); ctx.lineTo(-5, 5); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();

  const s = PATH[0];
  ctx.save(); ctx.translate(s.x + 6, s.y);
  const pg = Math.sin(G.t * 4) * .5 + .5;
  ctx.fillStyle = 'rgba(255,61,240,' + (.22 + pg * .2) + ')';
  ctx.beginPath(); ctx.ellipse(0, 0, 10 + pg * 3, 24 + pg * 4, 0, 0, 6.3); ctx.fill();
  ctx.strokeStyle = '#ff3df0'; ctx.lineWidth = 2; ctx.shadowBlur = 18; ctx.shadowColor = '#ff3df0';
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 24, 0, 0, 6.3); ctx.stroke();
  ctx.restore();
}

function drawBase() {
  const x = BASE.x, y = BASE.y, hpR = G.hp / G.maxHp;
  const col = hpR > .5 ? '109,255,158' : hpR > .25 ? '255,194,77' : '255,77,94';
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(12,24,42,.95)';
  ctx.strokeStyle = 'rgba(' + col + ',.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-26, -72, 76, 144, 8); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const rr = 26 + i * 13, a = G.t * (i % 2 ? -.7 : .9) + i;
    ctx.strokeStyle = 'rgba(' + col + ',' + (.5 - i * .12) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(10, 0, rr, a, a + 2.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(10, 0, rr, a + Math.PI, a + Math.PI + 2.1); ctx.stroke();
  }
  const pulse = .5 + Math.sin(G.t * 3) * .5;
  const grd = ctx.createRadialGradient(10, 0, 0, 10, 0, 30);
  grd.addColorStop(0, 'rgba(255,255,255,.95)');
  grd.addColorStop(.35, 'rgba(' + col + ',' + (.8 + pulse * .2) + ')');
  grd.addColorStop(1, 'rgba(' + col + ',0)');
  ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(10, 0, 22 + pulse * 5, 0, 6.3); ctx.fill();
  ctx.fillStyle = 'rgba(' + col + ',1)'; ctx.shadowBlur = 24; ctx.shadowColor = 'rgb(' + col + ')';
  ctx.beginPath(); ctx.arc(10, 0, 9, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(-22, 54, 68, 7);
  ctx.fillStyle = 'rgb(' + col + ')'; ctx.fillRect(-21, 55, 66 * Math.max(0, hpR), 5);
  ctx.font = '700 8px ui-monospace,monospace'; ctx.fillStyle = 'rgba(' + col + ',.9)';
  ctx.textAlign = 'center'; ctx.fillText('NEXUS CORE', 12, -58);
  ctx.restore();
}

function drawTower(t) {
  const def = TOWERS[t.type], lvl = t.lvl;
  ctx.save(); ctx.translate(t.x, t.y); ctx.scale(t.built, t.built);
  ctx.fillStyle = 'rgba(14,26,44,.96)';
  ctx.strokeStyle = def.glow + (.55 + lvl * .11) + ')'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(-16, -16, 32, 32, 5); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= lvl; i++) { ctx.fillStyle = def.color; ctx.fillRect(-14 + i * 6, 12, 4, 2.5); }
  if (t.pulse > 0) {
    ctx.strokeStyle = def.glow + t.pulse + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-18 - t.pulse * 6, -18 - t.pulse * 6, 36 + t.pulse * 12, 36 + t.pulse * 12, 7); ctx.stroke();
  }

  if (def.kind === 'cryo') {
    ctx.rotate(t.spin);
    ctx.shadowBlur = 12; ctx.shadowColor = def.color;
    ctx.strokeStyle = def.color; ctx.lineWidth = 2;
    for (let i = 0; i < 3 + lvl; i++) {
      const a = (i / (3 + lvl)) * 6.283;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * (12 + lvl), Math.sin(a) * (12 + lvl)); ctx.stroke();
    }
    ctx.fillStyle = '#dff0ff';
    ctx.beginPath(); ctx.arc(0, 0, 4.5 + Math.sin(G.t * 5) * .8, 0, 6.3); ctx.fill();
    ctx.shadowBlur = 0; ctx.restore(); return;
  }

  ctx.rotate(t.ang);
  const rec = t.recoil * 4;
  ctx.shadowBlur = 10; ctx.shadowColor = def.color;
  if (def.kind === 'gun') {
    ctx.fillStyle = 'rgba(20,38,62,1)'; ctx.strokeStyle = def.color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-9, -8, 18, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = def.color;
    const bars = 1 + Math.min(2, Math.floor(lvl / 1.5));
    for (let i = 0; i < bars; i++) {
      const o = bars === 1 ? 0 : (i - (bars - 1) / 2) * 5;
      ctx.fillRect(4 - rec, o - 1.6, 14 + lvl * 1.6, 3.2);
    }
  } else if (def.kind === 'missile') {
    ctx.fillStyle = 'rgba(32,26,12,1)'; ctx.strokeStyle = def.color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-10, -9, 20, 18, 4); ctx.fill(); ctx.stroke();
    const pods = 2 + Math.min(2, lvl);
    for (let i = 0; i < pods; i++) {
      const o = (i - (pods - 1) / 2) * 5.5;
      ctx.fillStyle = def.color; ctx.fillRect(2 - rec, o - 1.9, 12, 3.8);
      ctx.fillStyle = '#fff2cf'; ctx.fillRect(13 - rec, o - 1, 2, 2);
    }
  } else if (def.kind === 'laser') {
    ctx.fillStyle = 'rgba(36,14,36,1)'; ctx.strokeStyle = def.color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-10, -7, 20, 14, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = def.color; ctx.lineWidth = 2 + lvl * .6;
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(15 + lvl, 0); ctx.stroke();
    const ch = Math.min(1, t.beamT / 1.5);
    ctx.fillStyle = 'rgba(255,255,255,' + (.35 + ch * .65) + ')';
    ctx.beginPath(); ctx.arc(16 + lvl, 0, 2.2 + ch * 2.4, 0, 6.3); ctx.fill();
  }
  ctx.shadowBlur = 0; ctx.restore();

  if (def.kind === 'laser' && t.target && !t.target.dead) {
    drawBeam(t.x, t.y, t.target.x, t.target.y, def.color, 1 + Math.min(1, t.beamT / 2) * (2 + lvl));
    if (t.chain) for (const e of t.chain) if (!e.dead) drawBeam(t.target.x, t.target.y, e.x, e.y, def.color, 1.4);
  }
}
function drawBeam(x1, y1, x2, y2, color, w) {
  ctx.save();
  ctx.shadowBlur = 18; ctx.shadowColor = color;
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.globalAlpha = .75;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(.8, w * .35);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.restore();
}

function drawEnemy(e) {
  const d = e.d;
  if (e.flying) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.30)';
    ctx.beginPath(); ctx.ellipse(e.x + 6, e.y + 20, e.r * .8, e.r * .32, 0, 0, 6.3); ctx.fill();
    ctx.restore();
  }
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.ang);
  const frozen = e.frozen > 0, col = frozen ? '#9fd8ff' : d.color;
  ctx.shadowBlur = d.boss ? 26 : 12; ctx.shadowColor = col;

  if (d.boss) {
    ctx.rotate(Math.sin(G.t * 2) * .06);
    ctx.fillStyle = 'rgba(40,8,20,.95)'; ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * e.r, Math.sin(a) * e.r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = G.t * 1.4 + i * 2.1;
      ctx.beginPath(); ctx.arc(0, 0, e.r + 8 + i * 5, a, a + 1.4); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 7 + Math.sin(G.t * 6) * 1.6, 0, 6.3); ctx.fill();
  } else if (e.type === 'flyer') {
    const rot = G.t * 26;
    ctx.fillStyle = 'rgba(8,34,52,.92)'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(e.r, 0); ctx.lineTo(-e.r * .5, -e.r * .55); ctx.lineTo(-e.r * .5, e.r * .55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(190,240,255,.65)'; ctx.lineWidth = 1.3;
    const sides = [-1, 1];
    for (const sx of sides) {
      const py = sx * (e.r * .75);
      ctx.beginPath(); ctx.arc(-2, py, 6.5, rot, rot + 2.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-2, py, 6.5, rot + 3.14, rot + 5.34); ctx.stroke();
    }
    ctx.fillStyle = '#eafaff'; ctx.beginPath(); ctx.arc(e.r * .35, 0, 2.6, 0, 6.3); ctx.fill();
  } else if (e.type === 'tank') {
    ctx.fillStyle = 'rgba(48,12,18,.95)'; ctx.strokeStyle = col; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-e.r, -e.r * .78, e.r * 2, e.r * 1.56, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(e.r - 4, -3, 10, 6);
  } else if (e.type === 'walker') {
    ctx.fillStyle = 'rgba(48,26,10,.9)'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(e.r, 0); ctx.lineTo(-e.r * .7, -e.r * .8); ctx.lineTo(-e.r * .3, 0); ctx.lineTo(-e.r * .7, e.r * .8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    const l = Math.sin(e.wob) * 4;
    ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-2, -e.r * .6); ctx.lineTo(-6, -e.r - 3 + l);
    ctx.moveTo(-2, e.r * .6); ctx.lineTo(-6, e.r + 3 - l); ctx.stroke();
  } else if (e.type === 'phase') {
    ctx.globalAlpha = .55 + Math.sin(G.t * 7 + e.wob) * .3;
    ctx.fillStyle = 'rgba(60,20,90,.8)'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + G.t; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * e.r, Math.sin(a) * e.r); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.3); ctx.fill();
  } else if (e.type === 'runner') {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(e.r + 3, 0); ctx.lineTo(-e.r, -e.r * .6); ctx.lineTo(-e.r * .4, 0); ctx.lineTo(-e.r, e.r * .6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-e.r, 0); ctx.lineTo(-e.r - 10, 0); ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(10,40,26,.9)'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, 6.3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(e.r * .35, 0, 3, 0, 6.3); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.4;
    const sp = G.t * 9 + e.wob;
    ctx.beginPath(); ctx.arc(0, 0, e.r + 3, sp, sp + 1.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, e.r + 3, sp + 3.14, sp + 4.34); ctx.stroke();
  }
  ctx.shadowBlur = 0; ctx.restore();

  if (frozen) {
    ctx.save(); ctx.strokeStyle = 'rgba(190,230,255,.9)'; ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(140,200,255,.22)';
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore();
  } else if (e.slow > 0) {
    ctx.save(); ctx.strokeStyle = 'rgba(138,180,255,' + (.25 + e.slow * .4) + ')'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, 6.3); ctx.stroke(); ctx.restore();
  }
  if (e.hit > 0) {
    ctx.save(); ctx.globalAlpha = e.hit * .8; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.3); ctx.fill(); ctx.restore();
  }
  if (e.hp < e.maxHp) {
    const w = d.boss ? 70 : e.r * 2.2, r = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(e.x - w / 2, e.y - e.r - (d.boss ? 16 : 9), w, d.boss ? 6 : 3.5);
    ctx.fillStyle = r > .5 ? '#6dff9e' : r > .25 ? '#ffc24d' : '#ff4d5e';
    ctx.fillRect(e.x - w / 2 + .5, e.y - e.r - (d.boss ? 15.5 : 8.5), (w - 1) * r, d.boss ? 5 : 2.5);
    if (d.boss) {
      ctx.font = '700 9px ui-monospace,monospace'; ctx.fillStyle = '#ff6b8f'; ctx.textAlign = 'center';
      ctx.fillText('HIVE LORD', e.x, e.y - e.r - 21);
    }
  }
}

function drawFX() {
  for (const f of G.fx) {
    const k = 1 - f.life / f.max;
    if (f.kind === 'ring') {
      const r = f.r0 + (f.r1 - f.r0) * easeOut(k);
      ctx.save();
      ctx.strokeStyle = 'rgba(' + f.color + ',' + (1 - k) + ')';
      ctx.lineWidth = f.width * (1 - k * .7);
      ctx.shadowBlur = 20; ctx.shadowColor = 'rgb(' + f.color + ')';
      ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 6.3); ctx.stroke(); ctx.restore();
    } else if (f.kind === 'boom') {
      const r = f.r * easeOut(k) * 1.05;
      ctx.save();
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, Math.max(1, r));
      g.addColorStop(0, 'rgba(255,255,255,' + (1 - k) * .9 + ')');
      g.addColorStop(.4, hexA(f.color, (1 - k) * .7));
      g.addColorStop(1, hexA(f.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 6.3); ctx.fill(); ctx.restore();
    } else if (f.kind === 'cryoPulse') {
      const r = f.r * easeOut(k);
      ctx.save();
      ctx.strokeStyle = 'rgba(138,180,255,' + (1 - k) * .85 + ')'; ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.shadowBlur = 16; ctx.shadowColor = '#8ab4ff';
      ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 6.3); ctx.stroke();
      ctx.fillStyle = 'rgba(138,180,255,' + (1 - k) * .10 + ')';
      ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 6.3); ctx.fill(); ctx.restore();
    } else if (f.kind === 'bolt') {
      ctx.save();
      const a = Math.max(0, f.life / f.max);
      ctx.shadowBlur = 26; ctx.shadowColor = '#bfe4ff';
      ctx.strokeStyle = 'rgba(154,216,255,' + a + ')'; ctx.lineWidth = f.w + 4; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(f.pts[0].x, f.pts[0].y);
      for (const p of f.pts) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + a + ')'; ctx.lineWidth = f.w * .5; ctx.stroke();
      ctx.restore();
    } else if (f.kind === 'orbital') drawOrbital(f);
    else if (f.kind === 'singularity') drawSingularity(f);
  }
}

function drawOrbital(f) {
  const t = f.t;
  ctx.save();
  if (t < 1.5) {
    const k = t / 1.5;
    ctx.translate(f.x, f.y); ctx.rotate(t * 2.4);
    ctx.strokeStyle = 'rgba(77,243,255,' + (.5 + .5 * Math.sin(t * 22)) + ')';
    ctx.lineWidth = 2.5; ctx.shadowBlur = 20; ctx.shadowColor = '#4df3ff';
    const R = 170 - k * 90;
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * 6.283;
      ctx.beginPath(); ctx.arc(0, 0, R, a, a + .9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(Math.cos(a + .45) * (R - 18), Math.sin(a + .45) * (R - 18));
      ctx.lineTo(Math.cos(a + .45) * (R + 18), Math.sin(a + .45) * (R + 18)); ctx.stroke();
    }
    ctx.rotate(-t * 2.4);
    ctx.strokeStyle = 'rgba(255,61,240,.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 110 * (1 - k) + 14, 0, 6.3); ctx.stroke();
    ctx.restore();
    ctx.save();
    const gw = 4 + k * 10;
    const g = ctx.createLinearGradient(f.x, 0, f.x, f.y);
    g.addColorStop(0, 'rgba(77,243,255,0)'); g.addColorStop(1, 'rgba(77,243,255,' + (.25 + k * .5) + ')');
    ctx.fillStyle = g; ctx.fillRect(f.x - gw / 2, 0, gw, f.y);
    ctx.restore();
    return;
  }
  const p = t - 1.5;
  if (p < 1.0) {
    const a = Math.max(0, 1 - p / 1.0), w = 150 * Math.pow(a, .55) + 20;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(f.x - w, 0, f.x + w, 0);
    g.addColorStop(0, 'rgba(77,243,255,0)');
    g.addColorStop(.35, 'rgba(77,243,255,' + a * .65 + ')');
    g.addColorStop(.5, 'rgba(255,255,255,' + a + ')');
    g.addColorStop(.65, 'rgba(77,243,255,' + a * .65 + ')');
    g.addColorStop(1, 'rgba(77,243,255,0)');
    ctx.fillStyle = g; ctx.fillRect(f.x - w, 0, w * 2, H);
    const rg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 300 * (1 - p * .4));
    rg.addColorStop(0, 'rgba(255,255,255,' + a * .9 + ')');
    rg.addColorStop(.3, 'rgba(120,240,255,' + a * .55 + ')');
    rg.addColorStop(1, 'rgba(77,243,255,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(f.x, f.y, 320, 0, 6.3); ctx.fill();
    ctx.restore();
  }
  const ca = Math.max(0, f.life / f.max);
  ctx.save();
  ctx.strokeStyle = 'rgba(77,243,255,' + ca * .5 + ')'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(f.x, f.y, 100, 0, 6.3); ctx.stroke();
  ctx.fillStyle = 'rgba(20,60,80,' + ca * .3 + ')';
  ctx.beginPath(); ctx.arc(f.x, f.y, 100, 0, 6.3); ctx.fill();
  ctx.restore();
}

function drawSingularity(f) {
  const t = f.t;
  ctx.save();
  if (t < 4.6) {
    const open = Math.min(1, t / .4), close = t > 4.2 ? 1 - (t - 4.2) / .4 : 1;
    const s = open * close, R = 46 * s;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const a = G.t * (2.4 + i * .7) + i;
      ctx.strokeStyle = 'rgba(179,109,255,' + (.55 - i * .08) * s + ')';
      ctx.lineWidth = (7 - i) * s;
      ctx.beginPath(); ctx.arc(f.x, f.y, R + 22 + i * 24, a, a + 2.4); ctx.stroke();
    }
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, Math.max(1, R + 130));
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(.42, 'rgba(10,0,20,' + s + ')');
    g.addColorStop(.55, 'rgba(179,109,255,' + .75 * s + ')');
    g.addColorStop(.75, 'rgba(120,60,200,' + .25 * s + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, R + 130, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, 6.3); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,' + .8 * s + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(f.x, f.y, R + 2, 0, 6.3); ctx.stroke();
  } else {
    const p = (t - 4.6) / 1.8, a = Math.max(0, 1 - p);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 380);
    g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
    g.addColorStop(.25, 'rgba(214,168,255,' + a * .7 + ')');
    g.addColorStop(1, 'rgba(179,109,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, 380, 0, 6.3); ctx.fill();
  }
  ctx.restore();
}

function drawParticles(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.life -= dt;
    if (p.life <= 0) { G.parts.splice(i, 1); continue; }
    const d = Math.pow(1 / (1 + p.drag), dt * 4);
    p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}
function drawFloats(dt) {
  ctx.textAlign = 'center';
  for (let i = G.floats.length - 1; i >= 0; i--) {
    const f = G.floats[i];
    f.life -= dt;
    if (f.life <= 0) { G.floats.splice(i, 1); continue; }
    const k = 1 - f.life / f.max;
    ctx.globalAlpha = Math.min(1, f.life * 2.2);
    ctx.font = '700 11px ui-monospace,monospace'; ctx.fillStyle = f.color;
    ctx.fillText(f.txt, f.x, f.y - k * 26);
  }
  ctx.globalAlpha = 1;
}

function drawGhost() {
  const m = G.mouse;
  if (!m.over) return;
  if (G.armed) {
    const S = SUPERS[G.armed];
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(G.t * 1.6);
    ctx.strokeStyle = S.color; ctx.lineWidth = 2; ctx.shadowBlur = 18; ctx.shadowColor = S.color;
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283; ctx.beginPath(); ctx.arc(0, 0, 54, a, a + 1.0); ctx.stroke(); }
    ctx.rotate(-G.t * 1.6);
    ctx.globalAlpha = .35; ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.arc(0, 0, 300, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = .12; ctx.fillStyle = S.color;
    ctx.beginPath(); ctx.arc(0, 0, 300, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(-70, 0); ctx.lineTo(-18, 0); ctx.moveTo(18, 0); ctx.lineTo(70, 0);
    ctx.moveTo(0, -70); ctx.lineTo(0, -18); ctx.moveTo(0, 18); ctx.lineTo(0, 70); ctx.stroke();
    ctx.restore(); return;
  }
  if (!G.build) return;
  const def = TOWERS[G.build];
  const c = Math.floor(m.x / CELL), r = Math.floor(m.y / CELL);
  const ok = !blocked.has(c + ',' + r) && !G.towers.some(t => t.c === c && t.r === r) &&
    G.money >= def.cost && c >= 0 && r >= 0 && c < COLS && r < ROWS;
  const x = c * CELL + CELL / 2, y = r * CELL + CELL / 2;
  ctx.save(); ctx.globalAlpha = .9;
  ctx.strokeStyle = ok ? def.color : '#ff4d5e';
  ctx.fillStyle = ok ? def.glow + '.12)' : 'rgba(255,77,94,.14)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(c * CELL + 3, r * CELL + 3, CELL - 6, CELL - 6, 5); ctx.fill(); ctx.stroke();
  if (ok) {
    ctx.globalAlpha = .18; ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(x, y, def.tiers[0].range, 0, 6.3); ctx.fill();
    ctx.globalAlpha = .55; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(x, y, def.tiers[0].range, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawSelection() {
  const t = G.selected;
  if (!t || G.towers.indexOf(t) < 0) return;
  const def = TOWERS[t.type];
  ctx.save();
  ctx.strokeStyle = def.color; ctx.globalAlpha = .5; ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 7]); ctx.lineDashOffset = -G.t * 20;
  ctx.beginPath(); ctx.arc(t.x, t.y, towerRange(t), 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = .08; ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(t.x, t.y, towerRange(t), 0, 6.3); ctx.fill();
  ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(t.c * CELL + 1, t.r * CELL + 1, CELL - 2, CELL - 2, 5); ctx.stroke();
  if (t.target && !t.target.dead) {
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(t.target.x, t.target.y, t.target.r + 7, 0, 6.3); ctx.stroke();
  }
  ctx.restore();
}

function drawTopBar() {
  /* Wave, credits and core integrity live in the DOM strips now; drawing
     them here too cost 34px of board and said the same thing twice. What
     is left is live combat state, which has no home in the chrome. */
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,20,.7)'; ctx.fillRect(0, 0, W, 24);
  ctx.strokeStyle = 'rgba(77,243,255,.16)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 24.5); ctx.lineTo(W, 24.5); ctx.stroke();
  ctx.font = '700 11px ui-monospace,monospace'; ctx.textAlign = 'left';
  ctx.fillStyle = '#6f8bad';
  ctx.fillText('HOSTILES ' + G.enemies.length, 14, 16);
  ctx.fillText('KILLS ' + G.kills, 150, 16);
  ctx.fillText('LEAKS ' + G.leaks, 260, 16);
  if (G.speed > 1) { ctx.fillStyle = '#6dff9e'; ctx.fillText('\u25b6 ' + G.speed + 'x', 365, 16); }
  if (G.paused) { ctx.fillStyle = '#ffc24d'; ctx.textAlign = 'right'; ctx.fillText('PAUSED', W - 14, 16); }
  ctx.restore();
}

/* ============================================================
   MAIN LOOP
   ============================================================ */
let last = performance.now();
function frame(now) {
  let realDt = Math.min(.05, (now - last) / 1000);
  last = now;
  if (G.paused || !G.started || G.over) realDt = 0;

  TimeCtl.update();
  const dt = realDt * TimeCtl.scale * G.speed;
  G.t += dt;

  if (!G.over && G.started) {
    if (G.between) {
      G.prep -= realDt * G.speed;
      if (G.prep <= 0) { G.prep = 0; startWave(false); }
    }
    if (G.waveActive) {
      G.spawnClock += dt;
      while (G.spawnQ.length && G.spawnQ[0].t <= G.spawnClock) spawnEnemy(G.spawnQ.shift().type, G.wave);
      if (!G.spawnQ.length && !G.enemies.length) {
        G.waveActive = false;
        const cb = clearBonus(G.wave);
        G.money += cb;
        float(BASE.x - 50, BASE.y - 64, 'WAVE CLEAR +' + cb, '#6dff9e');
        toast('WAVE ' + G.wave + ' CLEARED');
        if (G.wave >= G.maxWave) gameOver(true);
        else { G.between = true; G.prep = PREP_TIME; }
        updateHUD();
      }
    }
    updateTowers(dt);
    updateBullets(dt);
    updateEnemies(dt);
  }
  updateSupers(dt, realDt);
  Feel.update(realDt);
  Flash.update(realDt);

  /* letterbox bars in device space, then draw the world scaled into the middle */
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#03060d';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(VIEW.s, 0, 0, VIEW.s, VIEW.ox, VIEW.oy);
  drawSurround();
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();   // keep shake inside the frame
  ctx.save();
  ctx.translate(W / 2 + Feel.x, H / 2 + Feel.y);
  if (Feel.roll) ctx.rotate(Feel.roll);
  ctx.translate(-W / 2, -H / 2);

  drawBackground();
  drawPath();
  drawBase();
  drawGhost();
  for (const t of G.towers) drawTower(t);
  drawSelection();
  for (const e of G.enemies) if (!e.flying) drawEnemy(e);
  for (const e of G.enemies) if (e.flying) drawEnemy(e);
  for (const b of G.bullets) {
    ctx.save();
    if (b.kind === 'gun') {
      ctx.shadowBlur = 8; ctx.shadowColor = b.color; ctx.strokeStyle = b.color; ctx.lineWidth = b.size;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * .012, b.y - b.vy * .012); ctx.stroke();
    } else {
      ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.shadowBlur = 12; ctx.shadowColor = '#ffb24d'; ctx.fillStyle = '#ffd98f';
      ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -3); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  drawParticles(dt);
  drawFX();
  drawFloats(realDt);

  if (G.stormDark > 0) {
    ctx.fillStyle = 'rgba(4,10,26,' + G.stormDark * .45 + ')';
    ctx.fillRect(-60, -60, W + 120, H + 120);
  }
  ctx.restore();

  const vg = ctx.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * .95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

  if (Flash.v > 0) {
    ctx.fillStyle = 'rgba(' + Flash.color + ',' + Math.min(1, Flash.v) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  drawTopBar();
  if (G.paused && G.started && !G.over) {
    ctx.fillStyle = 'rgba(3,6,13,.6)'; ctx.fillRect(0, 0, W, H);
    ctx.font = '700 28px ui-monospace,monospace'; ctx.fillStyle = '#4df3ff';
    ctx.textAlign = 'center'; ctx.fillText('-- PAUSED --', W / 2, H / 2);
  }
  ctx.restore();                       // leave the world clip
  drawBoardEdge();
  requestAnimationFrame(frame);
}

/* ============================================================
   UI
   ============================================================ */
const towerList = document.getElementById('towerList');
const superList = document.getElementById('superList');

TKEYS.forEach(function (k) {
  const d = TOWERS[k];
  const el = document.createElement('div');
  el.className = 'card'; el.dataset.k = k;
  el.innerHTML = '<div class="sw" style="background:' + d.color + ';box-shadow:0 0 10px ' + d.color + '"></div>' +
    '<div class="nm" style="color:' + d.color + '">' + d.name + '</div>' +
    '<div class="ds">' + d.desc + '</div>' +
    '<div class="cs">⬢ ' + d.cost + ' <span style="color:#3f5a7a">[' + d.key + ']</span>' +
    '<span class="tag ' + (d.air ? 'air' : 'gnd') + '">' + (d.air ? 'AIR+GND' : 'GND') + '</span></div>';
  el.onclick = function () { selectBuild(k); };
  towerList.appendChild(el);
});

Object.keys(SUPERS).forEach(function (k) {
  const s = SUPERS[k];
  const el = document.createElement('div');
  el.className = 'sup'; el.dataset.k = k;
  el.innerHTML = '<div class="cd"></div><div class="row"><div class="nm" style="color:' + s.color + '">' +
    s.name + '</div><div class="key">' + s.key + '</div></div><div class="ds">' + s.desc + '</div>';
  el.onclick = function () { armSuper(k); };
  superList.appendChild(el);
});

function selectBuild(k) {
  if (G.build === k) G.build = null;
  else { G.build = k; G.armed = null; G.selected = null; }
  updateHUD();
}

function renderPreview() {
  const box = document.getElementById('preview');
  const n = G.wave + 1;
  if (n > G.maxWave) { box.innerHTML = '<span class="pvhdr">FINAL WAVE REACHED</span>'; return; }
  const seen = new Set();
  for (let w = 1; w <= G.wave; w++) {
    const gs = waveComp(w);
    for (const g of gs) seen.add(g[0]);
  }
  let html = '<span class="pvhdr">INCOMING W' + n + (n % 10 === 0 ? ' <b style="color:#ff2b6b">BOSS</b>' : '') + '</span>';
  const comp = waveComp(n);
  for (const g of comp) {
    const type = g[0], count = g[1], d = ENEMIES[type];
    const isNew = !seen.has(type);
    html += '<span class="pvrow" title="counters ' + d.counters + '">' +
      '<i style="background:' + d.color + '"></i>' +
      '<span style="color:' + (isNew ? '#ffc24d' : '#cfe6ff') + '">' + d.name + (d.flying ? ' ✈' : '') + '</span>' +
      '<b>x' + count + '</b>' + (isNew ? '<em>NEW</em>' : '') + '</span>';
  }
  box.innerHTML = html;
}

const inspect = document.getElementById('inspect');
function updateHUD() {
  document.getElementById("hud").classList.toggle("inspecting", !!G.selected && !G.build && !G.armed);
  document.getElementById('sMoney').textContent = G.money;
  document.getElementById('sWave').textContent = G.wave + '/' + G.maxWave;
  document.getElementById('sHp').textContent = Math.max(0, Math.round(G.hp)) + '%';
  const bar = document.getElementById('sHpBar');
  bar.style.width = Math.max(0, G.hp / G.maxHp * 100) + '%';
  bar.style.background = G.hp > 50 ? 'linear-gradient(90deg,#6dff9e,#4df3ff)'
    : G.hp > 25 ? 'linear-gradient(90deg,#ffc24d,#ff9a3c)' : 'linear-gradient(90deg,#ff4d5e,#ff2b6b)';

  for (const el of towerList.children) {
    el.classList.toggle('sel', G.build === el.dataset.k);
    el.classList.toggle('poor', G.money < TOWERS[el.dataset.k].cost);
  }
  for (const el of superList.children) {
    const k = el.dataset.k, cd = G.cdTimers[k];
    el.classList.toggle('cool', cd > 0);
    el.classList.toggle('ready', cd <= 0);
    el.classList.toggle('armed', G.armed === k);
    el.querySelector('.cd').style.width = (cd / SUPERS[k].cd * 100) + '%';
    el.querySelector('.nm').textContent = SUPERS[k].name + (cd > 0 ? '  ' + Math.ceil(cd) + 's' : '  ●');
  }

  renderPreview();
  const wb = document.getElementById('waveBtn');
  wb.disabled = G.waveActive || G.over;
  wb.textContent = G.waveActive ? 'WAVE ' + G.wave + ' IN PROGRESS'
    : 'CALL WAVE ' + (G.wave + 1) + '  +⬢' + earlyBonus() +
      (G.between && G.started && !G.over ? '   ' + Math.ceil(G.prep) + 's' : '');
  document.getElementById('ffBtn').textContent = '▶ ' + G.speed + 'x';
  document.getElementById('shakeBtn').textContent = 'SHAKE ' + Math.round(Feel.strength * 100) + '%';
  document.getElementById('flashBtn').classList.toggle('off', Feel.reduceFlash);
  document.getElementById('motionBtn').classList.toggle('off', Feel.reduceMotion);
  const pb = document.getElementById('pauseBtn');
  pb.textContent = G.paused ? 'RESUME' : 'PAUSE';
  pb.classList.toggle('off', G.paused);
  document.getElementById('muteBtn').classList.toggle('off', !!G.muted);

  /* --- selection panel ---
     This used to rewrite inspect.innerHTML on every 250 ms tick, which
     destroyed and recreated the UPGRADE / SELL buttons underneath the
     pointer: a click whose press and release straddled a tick landed on a
     DOM node that no longer existed, so it never fired. Rebuild only when
     the selection actually changes; refresh the prices in place otherwise. */
  const sel = (G.selected && G.towers.indexOf(G.selected) >= 0) ? G.selected : null;
  const sig = sel ? sel.c + ',' + sel.r + '|' + sel.type + '|' + sel.lvl + '|' + sel.mode : 'none';
  if (sig !== inspSig) { inspSig = sig; buildInspect(sel); }
  if (sel) refreshInspectPrices(sel);
}

let inspSig = null;

function refreshInspectPrices(t) {
  const uc = upgradeCost(t);
  const bu = document.getElementById('btnUp'), bs = document.getElementById('btnSell');
  if (bu) {
    bu.disabled = uc == null || G.money < uc;
    bu.textContent = uc == null ? 'MAX TIER' : 'UPGRADE \u2b22' + uc + '  [U]';
  }
  if (bs) bs.textContent = 'SELL \u2b22' + Math.floor(towerValue(t) * .65);
}

function buildInspect(t) {
  if (!t) {
    inspect.innerHTML = '<div class="t" style="color:#6f8bad">NO SELECTION</div>' +
      '<div class="rows" style="color:#6f8bad">Click a tower card, then a grid tile, to build.' +
      '<br><br>Click a tower already on the board to retarget, upgrade [U] or sell it.</div>';
    return;
  }
  const def = TOWERS[t.type], st = towerStats(t), uc = upgradeCost(t);
  const dmgLabel = def.kind === 'laser' ? 'DPS' : def.kind === 'cryo' ? 'PULSE' : 'DAMAGE';
  const dmgValue = def.kind === 'laser' ? Math.round(st.dps) + ' x ramp'
    : def.kind === 'cryo' ? st.dmg + '  slow ' + Math.round(st.slow * 100) + '%'
      : st.dmg + (st.splash ? '  splash ' + st.splash : '');
  const rateLabel = def.kind === 'laser' ? 'MODE' : 'RATE';
  const rateValue = def.kind === 'laser' ? (st.chain ? 'BEAM + CHAIN' : 'CONTINUOUS') : st.rate.toFixed(2) + '/s';
  let html = '<div class="t" style="color:' + def.color + '">' + def.name + ' TIER ' + (t.lvl + 1) + '/4</div>' +
    '<div class="rows">' +
    '<div class="kv"><span>' + dmgLabel + '</span><b>' + dmgValue + '</b></div>' +
    '<div class="kv"><span>' + rateLabel + '</span><b>' + rateValue + '</b></div>' +
    '<div class="kv"><span>RANGE</span><b>' + st.range + '</b></div>' +
    '<div class="kv"><span>TARGETS</span><b style="color:' + (def.air ? '#4dd2ff' : '#ff8f4d') + '">' +
    (def.air ? 'AIR + GROUND' : 'GROUND ONLY') + '</b></div>';
  if (st.freeze) html += '<div class="kv"><span>SPECIAL</span><b style="color:#8ab4ff">FLASH-FREEZE</b></div>';
  if (st.salvo) html += '<div class="kv"><span>SPECIAL</span><b style="color:#ffc24d">TWIN SALVO</b></div>';
  if (st.chain) html += '<div class="kv"><span>SPECIAL</span><b style="color:#ff3df0">ARC CHAIN</b></div>';
  html += '</div>';
  html += '<div class="modes">' + MODES.map(function (m) {
    return '<button class="mode' + (t.mode === m.id ? ' on' : '') + '" data-m="' + m.id + '" title="' + m.hint + '">' + m.label + '</button>';
  }).join('') + '</div>';
  html += '<div class="btns"><button class="up" id="btnUp"' + (uc == null || G.money < uc ? ' disabled' : '') + '>' +
    (uc == null ? 'MAX TIER' : 'UPGRADE \u2b22' + uc + '  [U]') + '</button>' +
    '<button class="sell" id="btnSell">SELL \u2b22' + Math.floor(towerValue(t) * .65) + '</button></div>';
  inspect.innerHTML = html;
  for (const b of inspect.querySelectorAll('.mode')) {
    b.onclick = function (ev) {
      ev.stopPropagation(); t.mode = b.dataset.m; t.target = null; Snd.build(); updateHUD();
    };
  }
  const bu = document.getElementById('btnUp'), bs = document.getElementById('btnSell');
  if (bu) bu.onclick = function (e) { e.stopPropagation(); upgradeTower(t); };
  if (bs) bs.onclick = function (e) { e.stopPropagation(); sellTower(t); };
}

setInterval(function () { if (G.started && !G.over) updateHUD(); }, 250);

/* ---------- input ---------- */
function mousePos(ev) {
  const r = cv.getBoundingClientRect();
  const px = (ev.clientX - r.left) * (cv.width / r.width);
  const py = (ev.clientY - r.top) * (cv.height / r.height);
  return { x: (px - VIEW.ox) / VIEW.s, y: (py - VIEW.oy) / VIEW.s };
}
cv.addEventListener('mousemove', function (ev) {
  const p = mousePos(ev); G.mouse.x = p.x; G.mouse.y = p.y; G.mouse.over = true;
});
cv.addEventListener('mouseleave', function () { G.mouse.over = false; });
cv.addEventListener('pointerdown', function (ev) {
  if (ev.pointerType !== 'mouse') { const p = mousePos(ev); G.mouse.x = p.x; G.mouse.y = p.y; G.mouse.over = true; }
});
cv.addEventListener('contextmenu', function (ev) {
  ev.preventDefault(); G.build = null; G.armed = null; G.selected = null; updateHUD();
});
cv.addEventListener('click', function (ev) {
  Snd.init();
  if (!G.started || G.over) return;
  const p = mousePos(ev);
  if (G.armed) { fireSuper(G.armed, p.x, p.y); return; }
  const c = Math.floor(p.x / CELL), r = Math.floor(p.y / CELL);
  if (G.build) {
    if (placeTower(G.build, c, r) && (ev.pointerType === "touch" || matchMedia("(pointer: coarse)").matches || G.money < TOWERS[G.build].cost)) G.build = null;
    updateHUD(); return;
  }
  G.selected = G.towers.find(function (t) { return t.c === c && t.r === r; }) || null;
  updateHUD();
});

function cycleSpeed() { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 3 : 1; updateHUD(); }
function cycleShake() { Feel.strength = Feel.strength >= .8 ? .4 : Feel.strength >= .4 ? 0 : .8; updateHUD(); }

window.addEventListener('keydown', function (ev) {
  const k = ev.key.toLowerCase();
  if (k === ' ') { ev.preventDefault(); if (G.started && !G.over && !G.waveActive) startWave(true); return; }
  if (k === 'escape') { G.build = null; G.armed = null; G.selected = null; updateHUD(); return; }
  if (k === 'p') { G.paused = !G.paused; return; }
  if (k === 'm') { G.muted = Snd.mute(); toast(G.muted ? 'AUDIO MUTED' : 'AUDIO ON'); updateHUD(); return; }
  if (k === 'f') { cycleSpeed(); return; }
  if (k === 'u') {
    const sel = G.selected;
    if (!sel || G.towers.indexOf(sel) < 0) { Snd.err(); toast('NO TOWER SELECTED'); return; }
    upgradeTower(sel); return;
  }
  if (k === 'q') { Snd.init(); armSuper('orbital'); return; }
  if (k === 'w') { Snd.init(); armSuper('storm'); return; }
  if (k === 'e') { Snd.init(); armSuper('singularity'); return; }
  const idx = ['1', '2', '3', '4'].indexOf(k);
  if (idx >= 0) selectBuild(TKEYS[idx]);
});

document.getElementById('waveBtn').onclick = function () { Snd.init(); if (!G.waveActive && !G.over) startWave(true); };
document.getElementById('ffBtn').onclick = cycleSpeed;
document.getElementById('shakeBtn').onclick = cycleShake;
document.getElementById('flashBtn').onclick = function () { Feel.reduceFlash = !Feel.reduceFlash; updateHUD(); };
document.getElementById('motionBtn').onclick = function () { Feel.reduceMotion = !Feel.reduceMotion; updateHUD(); };
document.getElementById('pauseBtn').onclick = function () { G.paused = !G.paused; updateHUD(); };
document.getElementById('muteBtn').onclick = function () { G.muted = Snd.mute(); toast(G.muted ? 'AUDIO MUTED' : 'AUDIO ON'); updateHUD(); };

/* ---------- start / end ---------- */
const ov = document.getElementById('overlay');
function gameOver(won) {
  if (G.over) return;
  G.over = true; G.won = won; G.build = null; G.armed = null;
  TimeCtl.restore();
  const T = document.getElementById('ovTitle');
  T.textContent = won ? 'SECTOR SECURED' : 'CORE BREACH';
  T.style.color = won ? '#6dff9e' : '#ff4d5e';
  T.style.textShadow = won ? '0 0 30px rgba(109,255,158,.7)' : '0 0 30px rgba(255,77,94,.7)';
  document.getElementById('ovSub').textContent = won ? 'ALL 30 WAVES REPELLED' : 'NEXUS CORE DESTROYED';
  document.getElementById('ovText').innerHTML =
    'Waves survived: <b>' + (won ? G.maxWave : Math.max(0, G.wave - 1)) + '</b><br>' +
    'Hostiles eliminated: <b>' + G.kills + '</b> &nbsp;/&nbsp; leaked: <b>' + G.leaks + '</b><br>' +
    'Towers standing: <b>' + G.towers.length + '</b><br>' +
    'Credits remaining: <b>' + G.money + '</b>';
  document.getElementById('ovBtn').textContent = 'RUN IT AGAIN';
  paintDiff();                 // the end screen can change level before the retry
  ov.classList.add('results'); ov.classList.remove('hide');
  if (won) feedback('large', null, null, null, { flashColor: '109,255,158' });
  else { feedback('large', null, null, null, { flashColor: '255,77,94' }); Snd.over(); }
}

/* ---------- threat level picker (start screen only) ---------- */
const dpRow = document.querySelector('#diffPick .dpRow');
const dpBlurb = document.querySelector('#diffPick .dpBlurb');
function paintDiff() {
  for (const b of dpRow.children) b.classList.toggle('on', b.dataset.id === DIFFICULTY_ID);
  dpBlurb.textContent = PRESETS[DIFFICULTY_ID].blurb;
}
for (const id of Object.keys(PRESETS)) {
  const b = document.createElement('button');
  b.textContent = PRESETS[id].label;
  b.dataset.id = id;
  b.onclick = function () {
    DIFFICULTY_ID = id;
    DIFFICULTY_BASE = PRESETS[id].base;
    DIFFICULTY_ECON = PRESETS[id].econ;
    Snd.init(); Snd.laser();
    paintDiff(); updateHUD();
  };
  dpRow.appendChild(b);
}
paintDiff();

document.getElementById('ovBtn').onclick = function () {
  Snd.init();
  if (G.over) {
    Object.assign(G, {
      money: START_GOLD, hp: 100, wave: 0, enemies: [], towers: [], bullets: [], parts: [],
      fx: [], floats: [], spawnQ: [], spawnClock: 0, waveActive: false, between: true,
      prep: PREP_TIME, build: null, selected: null, armed: null, speed: 1,
      over: false, won: false, kills: 0, leaks: 0,
      cdTimers: { orbital: 0, storm: 0, singularity: 0 }, stormDark: 0, t: 0
    });
    Feel.reset(); Flash.reset(); TimeCtl.reset();
  }
  G.started = true;
  ov.classList.add('hide');
  updateHUD();
};

updateHUD();
requestAnimationFrame(frame);

// Browsers require a user gesture and may decline either request.
const full = document.getElementById('full');
const root = document.documentElement;
const enter = root.requestFullscreen || root.webkitRequestFullscreen;
function isFull() { return document.fullscreenElement || document.webkitFullscreenElement; }
async function expandGame() {
  try {
    if (!isFull() && enter) await enter.call(root);
    if (isFull()) await screen.orientation?.lock?.('landscape');
  } catch { /* CSS fills the available viewport on restricted browsers. */ }
}
full.hidden = !enter;
full.onclick = () => isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : expandGame();
for (const event of ['fullscreenchange','webkitfullscreenchange']) {
  document.addEventListener(event, () => { full.textContent = isFull() ? 'EXIT' : 'FULL'; resizeView(); });
}
document.getElementById('ovBtn').addEventListener('click', () => {
  if (matchMedia('(pointer: coarse)').matches) expandGame();
});
document.getElementById('back').onclick = () => { G.selected = null; updateHUD(); };
function pauseIfHidden() {
  if (G.started && !G.over && (document.hidden || document.getElementById('rotate').offsetWidth)) {
    G.paused = true;
    updateHUD();
  }
}
window.addEventListener('resize', pauseIfHidden);
document.addEventListener('visibilitychange', pauseIfHidden);
