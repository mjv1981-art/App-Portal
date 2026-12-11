'use strict';

const battleSupportArt = (() => {
  const dragon = new Image();
  dragon.src = 'assets/animation/dragon-support.png';
  // Mouth registration keeps the breath attached through the changing wing poses.
  const dragonMouth = [[61, 248], [60, 245], [42, 244], [46, 244],
    [43, 255], [45, 235], [51, 238], [43, 239]];

  const clamp = value => Math.max(0, Math.min(1, value));
  const envelope = (age, end, rise, fall) => clamp(age / rise) * clamp((end - age) / fall);

  function ellipse(ctx, x, y, rx, ry, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function groundGlow(ctx, x, y, radius) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, .56);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, '#ffe0a8b0');
    glow.addColorStop(.35, '#ef5e28a0');
    glow.addColorStop(.86, '#8e281d58');
    glow.addColorStop(1, '#8e281d00');
    ellipse(ctx, 0, 0, radius, radius, glow);
    ctx.restore();
  }

  function dimField(ctx, strength) {
    const { width, height } = ctx.canvas;
    ctx.save();
    ctx.globalAlpha = strength;
    const dusk = ctx.createRadialGradient(width * .51, height * .45, width * .13, width * .5, height * .5, width * .6);
    dusk.addColorStop(0, '#281b27a8');
    dusk.addColorStop(1, '#140e20');
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  function smoke(ctx, x, y, age, drift, count) {
    ctx.save();
    const opacity = ctx.globalAlpha;
    for (let index = 0; index < count; index++) {
      const life = (age * .91 + index / count) % 1;
      const gap = Math.sin(index * 41.7) * 30;
      const radius = 6 + life * 15;
      const px = x + gap + life * drift;
      const py = y - 4 - life * 49;
      ctx.globalAlpha = opacity * Math.sin(life * Math.PI) * .36;
      ellipse(ctx, px, py, radius, radius * .73, '#3a2b29');
      ellipse(ctx, px + radius * .24, py - 2, radius * .62, radius * .49, '#886e62');
    }
    ctx.restore();
  }

  function sparks(ctx, x, y, age, span, count) {
    ctx.save();
    const opacity = ctx.globalAlpha;
    ctx.lineCap = 'round';
    for (let index = 0; index < count; index++) {
      const life = (age * 1.8 + index * .61) % 1;
      const offset = Math.sin(index * 19.2) * span;
      const px = x + offset * (.42 + life);
      const py = y - life * (20 + index % 5 * 9);
      ctx.globalAlpha = opacity * (1 - life) * .88;
      ctx.strokeStyle = index % 3 ? '#ff8f45' : '#ffeaba';
      ctx.lineWidth = index % 2 + 1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - offset * .12, py + 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function breath(ctx, mouthX, mouthY, x, y, age, motion) {
    const fire = ctx.createLinearGradient(mouthX, mouthY, x, y);
    fire.addColorStop(0, '#fff4b8');
    fire.addColorStop(.37, '#ffcb60e8');
    fire.addColorStop(.74, '#f45a26ca');
    fire.addColorStop(1, '#c8341a21');
    const width = 34 + Math.sin(age * 22) * 7 * motion;
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.moveTo(mouthX, mouthY - 3);
    ctx.quadraticCurveTo(x + 23, y - 55, x - width, y + 8);
    ctx.quadraticCurveTo(x, y + 17, x + width, y - 1);
    ctx.quadraticCurveTo(x + 32, y - 50, mouthX, mouthY + 4);
    ctx.fill();
  }

  function drawDragon(ctx, cast, age, reducedMotion) {
    const { dragonX: cx, dragonY: cy } = cast;
    const mouthX = cx - 54;
    const mouthY = cy - 4;
    if (cast.breathing) {
      for (const [x, y] of cast.grounds) {
        groundGlow(ctx, x, y, 53);
        breath(ctx, mouthX, mouthY, x, y, age, reducedMotion ? 0 : 1);
        smoke(ctx, x, y, age, 72, reducedMotion ? 6 : 13);
        if (!reducedMotion) sparks(ctx, x, y, age, 50, 17);
      }
    }

    if (!dragon.complete || !dragon.naturalWidth) return;
    const frame = reducedMotion ? 0 : Math.floor(age * 11) % dragonMouth.length;
    const row = Math.floor(frame / 4);
    const column = frame % 4;
    const sx = Math.floor(column * dragon.naturalWidth / 4);
    const sy = Math.floor(row * dragon.naturalHeight / 2);
    const sw = Math.floor((column + 1) * dragon.naturalWidth / 4) - sx;
    const sh = Math.floor((row + 1) * dragon.naturalHeight / 2) - sy;
    const [ax, ay] = dragonMouth[frame];
    const scale = .371;
    ctx.drawImage(dragon, sx, sy, sw, sh, mouthX - ax * scale, mouthY - ay * scale, sw * scale, sh * scale);
  }

  function drawFirestorm(ctx, cast, age, reducedMotion) {
    const { x, y, radius, duration } = cast;
    ctx.save();
    ctx.globalAlpha = envelope(age, duration, .25, .6);
    groundGlow(ctx, x, y, radius);
    ctx.strokeStyle = '#ffc476b5';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 11]);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let index = 0; index < 7; index++) {
      const angle = index * 2.4;
      const px = x + Math.cos(angle) * radius * .69;
      const py = y + Math.sin(angle) * radius * .49;
      groundGlow(ctx, px, py, 23);
      const rise = reducedMotion ? 26 : 20 + (1 + Math.sin(age * 9 + angle)) * 12;
      const flame = ctx.createLinearGradient(px, py, px, py - rise);
      flame.addColorStop(0, '#ffe39ef0');
      flame.addColorStop(.44, '#f36f28dd');
      flame.addColorStop(1, '#993e2400');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(px - 12, py + 1);
      ctx.quadraticCurveTo(px - 13, py - rise * .55, px + 6, py - rise);
      ctx.quadraticCurveTo(px + 3, py - rise * .5, px + 12, py + 1);
      ctx.fill();
      smoke(ctx, px, py, age + index * .13, 12, reducedMotion ? 2 : 4);
      if (!reducedMotion) sparks(ctx, px, py, age + index * .2, 24, 5);
    }
    ctx.restore();
  }

  function drawArmageddon(ctx, cast, age, reducedMotion) {
    const pulse = age - cast.impactAge;
    if (pulse < 0) {
      const flare = ctx.createLinearGradient(0, 0, 0, 220);
      flare.addColorStop(0, '#e46a39a8');
      flare.addColorStop(1, '#3e214a00');
      ctx.save();
      ctx.globalAlpha = clamp(age / cast.impactAge);
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, ctx.canvas.width, 220);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = clamp(1 - pulse / 1.3);
    // Preserve the scattered pattern when a densely packed wave fills both roads.
    const stride = Math.max(1, Math.ceil(cast.impacts.length / 12));
    for (let index = 0; index < cast.impacts.length; index += stride) {
      const [x, y] = cast.impacts[index];
      groundGlow(ctx, x, y, 48);
      if (pulse < .36 && !reducedMotion) {
        const trail = ctx.createLinearGradient(x - 124, y - 225, x, y);
        trail.addColorStop(0, '#ff6a3100');
        trail.addColorStop(.64, '#ff6333bd');
        trail.addColorStop(1, '#fff1b0');
        ctx.strokeStyle = trail;
        ctx.lineWidth = 14 * clamp(1 - pulse / .36);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - 124, y - 225);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      smoke(ctx, x, y, pulse + index * .06, 21, reducedMotion ? 3 : 6);
      if (!reducedMotion) sparks(ctx, x, y, pulse + index * .1, 54, 8);
    }
    ctx.restore();
  }

  function draw(ctx, cast, age, reducedMotion) {
    if (cast.type === 'dragon') {
      drawDragon(ctx, cast, age, reducedMotion);
    } else if (cast.type === 'firestorm') {
      dimField(ctx, envelope(age, cast.duration, .35, .65) * .38);
      drawFirestorm(ctx, cast, age, reducedMotion);
    } else if (cast.type === 'armageddon') {
      dimField(ctx, envelope(age, cast.duration, .43, .74) * .62);
      drawArmageddon(ctx, cast, age, reducedMotion);
    }
  }

  return { draw };
})();
