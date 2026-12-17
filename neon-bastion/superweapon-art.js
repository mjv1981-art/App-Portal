'use strict';

const superweaponArt = Object.fromEntries(['tempest', 'accretion'].map(name => {
  const image = new Image();
  image.src = 'assets/' + name + '.webp';
  return [name, image];
}));

function superweaponSprite(name, x, y, width, height, rotation, opacity) {
  const image = superweaponArt[name];
  if (!image.naturalWidth || opacity <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha *= opacity;
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}

function energyPath(points, color, width) {
  poly(points, color + '36', width * 6);
  poly(points, color + 'a8', width * 2.6);
  poly(points, '#eefaff', width);
}

function lightningBranch(x, y, dx, dy, seed, count) {
  return Array.from({length:count + 1}, (_, i) => {
    const p = i / count;
    const bend = i === 0 || i === count ? 0 : Math.sin(seed + i * 7.7) * (18 + Math.abs(dy) * .04);
    return [x + dx * p + bend, y + dy * p];
  });
}

function drawTempest(fx, calm) {
  const {x, y, radius, age, duration} = fx;
  const entry = Math.min(1, age / .4);
  const exit = Math.min(1, (duration - age) / .46);
  const opacity = entry * exit;
  const angle = calm ? 0 : age * .4;
  ctx.globalAlpha = opacity * .82;
  circle(x, y, radius, '#b19eff88', false, 2);
  glow(x, y, radius * 1.5, '#734dff', .48);
  superweaponSprite('tempest', x, y - 54, radius * 2.5, radius * 1.5, angle, .75);
  superweaponSprite('tempest', x, y - 58, radius * 1.8, radius * 1.04, -angle * 1.4, .56);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 - angle;
    arc(x, y, radius + 5, a, a + .48, '#bca9ff', 3);
    if (calm) continue;
    const drift = (age * .52 + i * .31) % 1;
    const d = radius * (.38 + drift * .63);
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d - 55;
    line(px - 9, py - 17, px + 5, py + 3, '#d2c7ff91', 1.5);
  }
}

function drawSingularity(fx, calm) {
  const {x, y, radius, age, duration} = fx;
  const charge = Math.min(1, age / .45);
  const collapse = Math.min(1, (duration - age) / .52);
  const scale = (.48 + charge * .52) * Math.sqrt(collapse);
  const spin = calm ? 0 : age * (1.15 + age * .19);
  ctx.globalAlpha = charge * .94;
  circle(x, y, radius, '#8bfff38a', false, 2);
  glow(x, y, radius * 1.16, '#1297c7', .42 * collapse);
  superweaponSprite('accretion', x, y, radius * 2.18 * scale, radius * 1.77 * scale, spin, .9);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256 + spin;
    arc(x, y, radius * .76 * scale, a, a + .6, '#7df4df', 2);
  }
  if (calm) return;
  for (let i = 0; i < 26; i++) {
    const t = (age * .81 + i * .173) % 1;
    const a = i * 2.399 - t * 2.3 - spin;
    const r = radius * (.17 + .87 * (1 - t) ** 1.4);
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .87;
    line(px, py, x + Math.cos(a + .22) * (r + 10), y + Math.sin(a + .22) * (r + 10) * .87, '#91ffe0af', 1.6);
    circle(px,py,1.7,'#e3ffed',true);
  }
}

function drawOrbitalReticle(fx, calm) {
  const {x, y, radius, age} = fx;
  ctx.globalAlpha = age < .7 ? .88 : .56;
  circle(x, y, radius, '#ffab656e', false, 2);
  if (age >= .7) return;
  const spin = calm ? 0 : age * 2;
  for (let i = 0; i < 4; i++) {
    const a = spin + i * Math.PI / 2;
    const focus = radius * (1 - .76 * age / .7);
    arc(x, y, focus, a, a + .49, '#ffd195', 4);
    line(x + Math.cos(a) * (focus + 6), y + Math.sin(a) * (focus + 6),
      x + Math.cos(a) * (focus + 18), y + Math.sin(a) * (focus + 18), '#ffb46d', 2);
  }
  glow(x, y, radius * .72, '#ff8b3f', .44);
}

function drawOrbitalLance(fx, calm) {
  const {x, y, age, duration, radius} = fx;
  const t = age / duration;
  const strength = (1 - t) ** 1.8;
  ctx.globalAlpha = (calm ? .74 : 1) * (1 - t);
  const width = 6 + 67 * strength, sx = x - 75;
  line(sx, -70, x, y, '#ff552349', width * 3);
  line(sx, -70, x, y, '#ffa250a3', width * 1.7);
  line(sx, -70, x, y, '#fff2c9', width * .53);
  glow(x, y, radius * 1.8, '#ff7533', calm ? .35 : .93);
  circle(x, y, Math.max(1, radius * t * 1.4), '#ffd78c', false, 2 + 4 * strength);
  for (let i = 0; i < 12 && !calm; i++) {
    const a = i * 2.399;
    const r = radius * (.2 + t * (1 + (i % 4) * .24));
    line(x + Math.cos(a) * r, y + Math.sin(a) * r,
      x + Math.cos(a) * (r + 24 * strength), y + Math.sin(a) * (r + 24 * strength), '#ffc16e', 2.4);
  }
}

function drawStrike(fx, calm) {
  const {x, y, seed, age, duration} = fx;
  const strength = 1 - age / duration;
  ctx.globalAlpha = (calm ? .73 : 1) * strength;
  const reach = 137;
  const topX = x + Math.sin(seed) * 40;
  const branch = lightningBranch(topX, y - reach, x - topX, reach, seed, 9);
  energyPath(branch, '#a38aff', calm ? 1.8 : 3);
  for (let i = 2; i < 8; i += 2) {
    const [bx, by] = branch[i];
    const sign = i % 4 === 0 ? -1 : 1;
    energyPath(lightningBranch(bx, by, sign * (34 + i * 5), 31 + i * 6, seed + i, 5), '#b3a8ff', 1.2);
  }
  glow(x, y, 94, '#9661ff', calm ? .32 : 1);
  circle(x, y, 10 + 60 * (1 - strength), '#d9cbff', false, 2);
}

function drawRiftCollapse(fx, calm) {
  const {x, y, radius, age, duration} = fx;
  const t = age / duration;
  const reach = radius * (.06 + 1.42 * (1 - (1 - t) ** 2));
  ctx.globalAlpha = (1 - t) * (calm ? .72 : 1);
  glow(x, y, radius * 1.65, '#36e8c9', calm ? .28 : .68);
  circle(x, y, Math.max(1, radius * .29 * (1 - t)), '#07101a', true);
  circle(x, y, reach, '#c8fff1', false, 2 + 8 * (1 - t));
  circle(x, y, reach * .72, '#529bff', false, 2.2);
  if (calm) return;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const tail = reach * (.51 + i % 4 * .06);
    line(x + Math.cos(a) * tail, y + Math.sin(a) * tail,
      x + Math.cos(a) * reach, y + Math.sin(a) * reach, '#8fffdf', 1.5);
  }
}

const superweaponPainters = {
  orbital: drawOrbitalReticle, column: drawOrbitalLance,
  storm: drawTempest, bolt: drawStrike, rift: drawSingularity, 'rift-collapse': drawRiftCollapse
};

function drawSuperweapon(fx) {
  const painter = superweaponPainters[fx.kind];
  if (!painter) return false;
  painter(fx, motionPreference.matches || !prefs.shake);
  return true;
}
