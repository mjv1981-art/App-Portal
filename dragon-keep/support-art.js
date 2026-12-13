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

  // Paint soft-edged heat and soot once, then advect them with the plume.
  function brush(stops) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 96;
    const c = tile.getContext('2d');
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
    return tile;
  }

  const flame = brush(['#fffbc9', '#ffcf54f0', '#ff651acc', '#cb290b6a', '#a6170000']);
  const soot = brush(['#251926cb', '#413039a1', '#50373155', '#39211d00']);
  const halo = brush(['#fff8aa', '#ff9b32aa', '#ff480b48', '#ff330000']);
  function dab(ctx, tile, x, y, w, h = w) {
    ctx.drawImage(tile, x - w, y - h, w * 2, h * 2);
  }

  function burn(ctx, x, y, time, size, still) {
    const age = still ? .3 : time;
    dab(ctx, soot, x, y + 2, size * 1.3, size * .48);
    for (let i = 0; i < 16; i++) {
      const t = (age * (1.7 + i % 3 * .26) + i * .618) % 1;
      const sx = Math.sin(i * 37) * size * .76;
      const h = size * (.6 + .6 * Math.cos(i * 5) ** 2);
      const r = size * (.18 + .25 * (1 - t));
      const px = x + sx + Math.sin(7 * t + i) * t * 7;
      const py = y - h * t + Math.cos(i) * size * .12;
      ctx.save();
      ctx.globalAlpha *= 1 - t * t;
      dab(ctx, flame, px, py, r * 1.25, r * 1.6);
      ctx.restore();
    }
  }

  function tongues(ctx, x, y, time, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    for (let i = 0; i < 21; i++) {
      const phase = i * 23.4 + time * (8 + i % 5);
      const offset = Math.sin(i * 16.3) * .83;
      const height = (.73 + .29 * Math.sin(phase) + .24 * Math.cos(phase * .63)) * (1.24 - .65 * Math.abs(offset));
      const curl = Math.sin(phase * .71) * .27;
      const w = .08 + .09 * (1 + Math.sin(phase * .57));
      ctx.save();
      ctx.translate(offset, Math.cos(i * 17) * .14);
      ctx.scale(1, height);
      for (const color of ['#fc490e9c', '#ffb31dbd', '#fff3a0cc']) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        ctx.bezierCurveTo(-w * 1.5, -.33, curl * 1.9, -.52, curl - .09, -1.25);
        ctx.bezierCurveTo(curl + .35, -.64, -curl * .33, -.69, w, -.23);
        ctx.quadraticCurveTo(w, .1, -w, 0);
        ctx.fill();
        ctx.scale(.68, .68);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function breath(ctx, mx, my, x, y, age, motion) {
    const time = motion ? age : .4;
    ctx.save();
    ctx.lineCap = 'round';
    // Widening, interleaved streams. Each eddy travels from jaw to ground.
    for (let strand = -2; strand <= 2; strand++) {
      for (let i = 0; i < 19; i++) {
        const t = (i + (time * 6 + strand + 2) % 1) / 19;
        const phase = t * 13 - time * 18 + strand * 2;
        const r = 4 + t * (15 + 5 * Math.sin(phase));
        const px = mx + (x - mx) * t + t * (strand * 11 + 9 * Math.sin(phase));
        const py = my + (y - my) * t - 27 * t * (1 - t) + t * 6 * Math.cos(phase);
        dab(ctx, flame, px, py, r, r * 1.32);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let strand = -3; strand <= 3; strand++) {
      ctx.beginPath();
      ctx.moveTo(mx, my);
      for (let i = 1; i <= 24; i++) {
        const t = i / 24;
        const curl = Math.sin(14 * t - time * 16 + strand) * 8 + Math.cos(t * 34 - time * 31) * 3;
        ctx.lineTo(mx + (x - mx) * t + (strand * 8 + curl) * t, my + (y - my) * t - 27 * t * (1 - t));
      }
      ctx.strokeStyle = strand % 2 ? '#ff9b235c' : '#ffca524e';
      ctx.lineWidth = 2 + Math.cos(strand + time * 12);
      ctx.stroke();
    }
    dab(ctx, halo, mx, my, 15);
    dab(ctx, halo, x, y, 67, 29);
    ctx.strokeStyle = '#fff3acbd';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const t = (time * 2.9 + i * .618) % 1;
      const dx = x - mx + Math.sin(i * 33) * 42;
      const dy = y - my - Math.cos(i) * 15;
      ctx.beginPath();
      ctx.moveTo(mx + dx * t, my + dy * t);
      ctx.lineTo(mx + dx * t * .93, my + dy * t * .93);
      ctx.stroke();
    }
    ctx.restore();
  }


  function drawDragon(ctx, cast, age, reducedMotion) {
    const { dragonX: cx, dragonY: cy } = cast;
    const mouthX = cx - 54;
    const mouthY = cy - 4;
    if (!reducedMotion) {
      dab(ctx, soot, cx + 16, cy + 109, 83, 24);
      for (const mark of cast.impacts) {
        const t = (age - mark.at) / .75;
        if (t < 0 || t >= 1) continue;
        ctx.save();
        ctx.globalAlpha *= (1 - t) * .83;
        dab(ctx, soot, mark.x, mark.y, 55, 16);
        dab(ctx, halo, mark.x, mark.y, 43, 13);
        sparks(ctx, mark.x, mark.y, age, 27, 8);
        ctx.restore();
      }
    }
    if (cast.breathing) {
      for (const [x, y] of cast.grounds) {
        groundGlow(ctx, x, y, 77);
        smoke(ctx, x, y, age, 72, reducedMotion ? 6 : 13);
        breath(ctx, mouthX, mouthY, x, y, age, !reducedMotion);
        burn(ctx, x, y, age, 40, reducedMotion);
        tongues(ctx, x, y, reducedMotion ? .3 : age, 40);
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
    ctx.save();
    ctx.globalAlpha = envelope(age, cast.duration, .1, .23);
    groundGlow(ctx, cast.x, cast.y, cast.radius);
    for (const { at, x, y } of cast.strikes) {
      const t = age - at;
      if (t < -.28 || t > 1.65) continue;
      ctx.save();
      if (t < 0) {
        const p = 1 + t / .28;
        dab(ctx, halo, x, y, 37 * p, 14 * p);
        if (!reducedMotion) {
          ctx.translate(x + 147 * (1 - p * p), y - 360 * (1 - p * p));
          ctx.rotate(.39);
          for (let i = 15; i >= 0; i--) {
            const u = i / 16;
            ctx.globalAlpha = (1 - u) ** 1.3;
            dab(ctx, flame, Math.sin(i * 3 + age * 31) * u * 11, -i * 8, 20 - 12 * u, 29);
          }
          ctx.globalCompositeOperation = 'lighter';
          for (let j = 0; j < 19; j++) {
            const u = (age * 5 + j * .618) % 1;
            const sx = Math.sin(j * 41) * (10 + u * 13);
            ellipse(ctx, sx, -u * 133, 1.3 * (1 - u), 10 * (1 - u), '#ffb248');
          }
          dab(ctx, halo, 0, 0, 40);
          ellipse(ctx, 0, 0, 7, 10, '#fffde3');
        }
      } else {
        ctx.globalAlpha *= clamp((1.65 - t) * 1.6);
        dab(ctx, soot, x, y, 48, 19);
        for (let i = 0; i < 8; i++) {
          const u = (t * .93 + i * .618) % 1;
          ctx.save();
          ctx.globalAlpha *= Math.sin(u * Math.PI) * .68;
          dab(ctx, soot, x + Math.cos(i * 5) * 22 + u * 23, y - u * 83, 12 + 26 * u);
          ctx.restore();
        }
        const size = 29 + 24 * Math.exp(-t * 8);
        burn(ctx, x, y, t, size, reducedMotion);
        tongues(ctx, x, y, reducedMotion ? .3 : t, size);
        if (!reducedMotion && t < .43) {
          const u = t / .43;
          ctx.globalAlpha *= 1 - u;
          const spread = 1 - (1 - u) ** 4;
          ctx.strokeStyle = '#ffcd7db3';
          ctx.lineWidth = 1 + 5 * (1 - spread);
          ctx.beginPath();
          ctx.arc(x + (cast.x - x) * spread, y + (cast.y - y) * spread, cast.radius * spread, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < 30; i++) {
            const dx = Math.sin(i * 27) * (40 + i * 2);
            const dy = 117 * u - 62 - (i * 19 % 94);
            const r = 1 + i % 3;
            ellipse(ctx, x + u * dx, y + u * dy, r, r * 1.4, i % 3 ? '#ffc24b' : '#442623');
          }
          ctx.globalCompositeOperation = 'lighter';
          dab(ctx, halo, x, y, 108 * (1 - u), 76 * (1 - u));
        }
      }
      ctx.restore();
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
