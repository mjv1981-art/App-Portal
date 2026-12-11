'use strict';

const sceneryMotion = (() => {
  const tau = 2 * Math.PI;
  // Water patches are centered inside the painted channels so the banks stay fixed.
  // Each entry is x, y, radii, and the local downstream direction.
  const water = {
    ashglass: [
      [677, 39, 18, 21, 10, 13], [714, 92, 23, 16, 12, 7],
      [755, 126, 18, 12, 8, 11], [778, 169, 18, 23, 1, 14],
      [780, 224, 21, 20, 1, 13], [784, 267, 18, 11, -4, 8],
      [752, 365, 16, 16, -6, 13], [729, 412, 18, 24, -3, 15],
      [731, 453, 16, 11, 7, 7], [782, 487, 28, 11, 12, 7],
      [834, 517, 23, 10, 10, 6], [875, 550, 22, 14, 10, 9],
      [907, 594, 18, 19, 3, 12], [913, 632, 15, 13, -1, 11]
    ],
    briarwater: [
      [106, 270, 30, 11, 5, 1], [165, 319, 22, 13, -5, 2],
      [195, 343, 27, 12, 7, 0], [279, 361, 38, 10, -5, 2],
      [327, 327, 23, 9, 6, 0], [422, 316, 21, 13, -6, 1],
      [497, 275, 17, 9, 5, 1], [666, 19, 25, 9, 6, 0],
      [820, 33, 29, 9, -5, 1], [887, 56, 23, 11, 6, 1],
      [968, 82, 21, 8, -5, 0], [562, 630, 20, 10, -5, 1],
      [640, 576, 30, 12, 5, 1], [723, 533, 27, 11, -6, 0],
      [844, 478, 24, 10, 6, 1], [910, 495, 31, 15, -7, 0],
      [979, 511, 26, 8, 6, 1], [1041, 479, 20, 11, 5, 1]
    ],
    stormwatch: [
      [966, 28, 20, 8, -6, 5], [930, 74, 6, 18, -5, 20],
      [942, 68, 7, 21, -7, 23], [954, 72, 6, 16, -7, 21],
      [925, 96, 22, 7, -12, 3], [876, 114, 24, 7, -12, 4],
      [785, 132, 23, 8, -11, 4], [752, 145, 14, 7, 4, 8],
      [798, 167, 21, 7, 13, 5], [844, 185, 24, 8, 12, 6]
    ]
  };
  const currents = {
    ashglass: [
      [[665, 19], [683, 62], [727, 105], [778, 157], [773, 219], [784, 271]],
      [[754, 352], [730, 404], [732, 447], [786, 486], [843, 524], [889, 567], [913, 620], [911, 654]]
    ],
    briarwater: [
      [[72, 268], [119, 281], [166, 322], [207, 341]],
      [[235, 358], [294, 359], [344, 333], [404, 319], [489, 279]],
      [[810, 33], [860, 48], [910, 64], [968, 78]],
      [[557, 627], [620, 587], [678, 557], [740, 526]],
      [[837, 474], [881, 480], [934, 495], [1002, 512], [1064, 502]]
    ],
    stormwatch: [
      [[958, 55], [952, 69], [944, 84], [932, 99]],
      [[943, 59], [937, 75], [925, 92], [909, 101]],
      [[907, 104], [880, 114], [836, 119], [790, 133], [748, 146]],
      [[749, 151], [783, 162], [826, 177], [862, 189]]
    ]
  };
  const meadow = {
    ashglass: [[42, 154, .8], [251, 46, 1], [414, 257, .8], [456, 309, .8], [548, 372, .85], [641, 203, .85], [720, 207, 1.08], [700, 384, .85], [688, 432, .85], [785, 450, .85], [808, 567, .8], [966, 520, .92], [1041, 585, 1]],
    briarwater: [[53, 320, .9], [134, 296, 1.15], [244, 379, .85], [347, 378, 1.02], [476, 367, 1.06], [519, 323, 1.16], [572, 553, .97], [654, 563, 1.14], [801, 510, .92], [931, 531, 1.13], [1052, 436, 1.18], [793, 50, 1.06], [1016, 85, .96]],
    emberglass: [[37, 177, .79], [61, 391, .75], [144, 401, .80], [334, 275, .76], [473, 248, .8], [548, 299, .77], [667, 385, .88], [730, 567, .95], [855, 557, .8], [962, 489, .86], [1036, 408, .8], [325, 629, .87]],
    stormwatch: [[30, 171, .80], [102, 398, .9], [229, 380, .9], [284, 273, .75], [486, 372, .8], [564, 302, .72], [716, 223, .82], [725, 192, .82], [1011, 429, .86], [1011, 530, .86], [844, 607, .83], [342, 593, .82], [170, 537, .77]]
  };
  const grasses = {
    ashglass: ['#28371c', '#52642a', '#839748', '#a5a85a'],
    briarwater: ['#344723', '#546737', '#708b4c', '#9da45d'],
    emberglass: ['#59472c', '#856839', '#a28852', '#c8a970'],
    stormwatch: ['#4c473d', '#716859', '#96896f', '#b2a386']
  };
  const pennants = {
    ashglass: { x: 171, mount: 18, top: -90, direction: -1, cloth: ['#813a25', '#bf442d', '#e47c44'], trim: '#f1bd71' },
    emberglass: { x: 407, mount: 54, top: -56, direction: 1, cloth: ['#88411c', '#c97633', '#e9ab62'], trim: '#ffe0a0' },
    stormwatch: { x: 167, mount: 18, top: -173, direction: -1, cloth: ['#152f50', '#345d83', '#729bb4'], trim: '#e5e9db' }
  };
  const lightPoints = {
    briarwater: [[248, 187, 8], [284, 188, 8], [70, 328, 6], [140, 349, 6]],
    emberglass: [[224, 279, 9], [320, 228, 11]],
    stormwatch: [[135, 144, 11], [182, 145, 10], [207, 145, 11], [193, 230, 8], [231, 352, 8], [279, 359, 8], [339, 360, 9], [143, 365, 12]]
  };
  const banners = [[90, 218, 8, 23], [129, 219, 6, 24], [229, 243, 7, 25], [298, 270, 8, 27]];
  const flag = { x: 95, y: 14, width: 164, height: 63, pad: 47, frames: 44, period: 2.05 };

  function surface(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  }

  function currentPath(points) {
    let length = 0;
    const sections = points.slice(1).map(([x, y], i) => {
      const [startX, startY] = points[i];
      const dx = x - startX;
      const dy = y - startY;
      const span = Math.hypot(dx, dy);
      const section = { x: startX, y: startY, dx, dy, start: length, span };
      length += span;
      return section;
    });
    return { sections, length };
  }

  const grassFrame = { size: 70, frames: 32, columns: 8, period: 2.7 };

  function grassSheet(stage) {
    const { size, frames, columns } = grassFrame;
    const palette = grasses[stage];
    const sheet = surface(size * columns, size * frames / columns);
    const blades = [
      [-9, -34, 24, 1.6], [-7, -23, 39, 1.8], [-4, -11, 48, 2.2],
      [3, 2, 52, 1.9], [7, 24, 42, 1.6], [11, 34, 33, 1.8],
      [6, 33, 22, 2], [-12, -30, 17, 1.9], [12, 27, 19, 1.7],
      [-3, -19, 31, 1.8], [5, 12, 43, 1.6], [9, 21, 29, 1.8]
    ];
    for (let frame = 0; frame < frames; frame++) {
      const phase = frame / frames * tau;
      sheet.save();
      sheet.translate(frame % columns * size + size / 2, Math.floor(frame / columns) * size + size - 8);
      sheet.fillStyle = '#22271a58';
      sheet.beginPath();
      sheet.ellipse(1, 1, 14, 3, 0, 0, tau);
      sheet.fill();
      blades.forEach(([root, tip, height, width], index) => {
        const swing = Math.sin(phase - index * .14) * (height / 56) ** 1.4;
        const end = tip * .64 + swing * 12;
        const rise = height - Math.abs(swing) * 5;
        const base = index % 3 - 1;
        sheet.fillStyle = palette[index % palette.length];
        sheet.beginPath();
        sheet.moveTo(root - width, base);
        sheet.quadraticCurveTo(root * .46 + tip * .31 + swing * 5, -rise * .6, end, -rise);
        sheet.quadraticCurveTo(root + tip * .22 + swing * 9 + width, -rise * .40, root + width, base + 1);
        sheet.fill();
        if (stage === 'briarwater' && (index === 2 || index === 3 || index === 10)) {
          sheet.fillStyle = index === 3 ? '#996d40' : '#785937';
          sheet.beginPath();
          sheet.ellipse(end, -rise + 1, 1.8, 4.6, (root - end) / 34, 0, tau);
          sheet.fill();
        }
      });
      sheet.restore();
    }
    return sheet.canvas;
  }

  function drawGrass(ctx, grass, stage, clock) {
    const { size, frames, columns, period } = grassFrame;
    ctx.globalAlpha = .9;
    for (const [index, [x, y, scale]] of meadow[stage].entries()) {
      const frame = Math.floor(clock * frames / period + index * 4.3) % frames;
      const footprint = size * scale;
      ctx.drawImage(grass, frame % columns * size, Math.floor(frame / columns) * size, size, size,
        x - footprint / 2, y - (size - 8) * scale, footprint, footprint);
    }
    ctx.globalAlpha = 1;
  }

  function waterPatch(source, x, y, rx, ry, dx, dy, index) {
    const tile = surface(rx * 2, ry * 2);
    tile.drawImage(source, x - rx, y - ry, rx * 2, ry * 2, 0, 0, rx * 2, ry * 2);
    tile.globalCompositeOperation = 'destination-in';
    tile.translate(rx, ry);
    tile.scale(1, ry / rx);
    const edge = tile.createRadialGradient(0, 0, 0, 0, 0, rx);
    edge.addColorStop(.24, '#000');
    edge.addColorStop(.66, '#000b');
    edge.addColorStop(1, '#0000');
    tile.fillStyle = edge;
    tile.fillRect(-rx, -rx, rx * 2, rx * 2);
    return { image: tile.canvas, x, y, rx, ry, dx, dy, offset: (index * .618034) % 1 };
  }

  function prepare(stage, source) {
    return {
      stage: stage.id,
      water: (water[stage.id] || []).map((point, index) => waterPatch(source, ...point, index)),
      currents: (currents[stage.id] || []).map(currentPath),
      meadow: grassSheet(stage.id)
    };
  }

  function breezyFlag(image) {
    const { x, y, width, height, pad, frames } = flag;
    const frameHeight = height + pad * 2;
    const sheet = surface(width * 4, frameHeight * Math.ceil(frames / 4));
    for (let frame = 0; frame < frames; frame++) {
      const left = frame % 4 * width;
      const top = Math.floor(frame / 4) * frameHeight;
      const phase = frame / frames * tau;
      for (let column = 0; column < width; column++) {
        const awayFromMast = 1 - column / (width - 1);
        const wave = awayFromMast ** 1.38 * (
          31 * Math.sin(phase - awayFromMast * 6) + 11 * Math.sin(phase * 2 - awayFromMast * 3.4)
        );
        sheet.drawImage(image, x + column, y, 1, height, left + column, top + pad + wave, 1, height);
      }
    }
    return sheet.canvas;
  }

  function keepPlate(ambience, image, x, y, scale) {
    ambience.keep = { image, x, y, scale };
    if (ambience.stage !== 'briarwater') return image;
    const plate = surface(image.naturalWidth, image.naturalHeight);
    plate.drawImage(image, 0, 0);
    plate.clearRect(flag.x, flag.y, flag.width, flag.height);
    ambience.keep.flagSheet = breezyFlag(image);
    return plate.canvas;
  }

  function drawFlag(ctx, keep, clock, reducedMotion) {
    const { x, y, width, height, pad, frames, period } = flag;
    const frameHeight = height + pad * 2;
    if (reducedMotion) {
      ctx.drawImage(keep.image, x, y, width, height, x, y, width, height);
      return;
    }
    const frame = Math.floor(clock / period * frames) % frames;
    const span = width * 1.24;
    ctx.drawImage(keep.flagSheet, frame % 4 * width, Math.floor(frame / 4) * frameHeight,
      width, frameHeight, x + width - span, y - pad, span, frameHeight);
  }

  function drawWater(ctx, patches, clock, stage) {
    const falls = stage === 'stormwatch';
    const rate = falls ? .70 : stage === 'ashglass' ? .50 : .34;
    for (const { image, x, y, rx, ry, dx, dy, offset } of patches) {
      const p = (clock * rate + offset) % 1;
      const drift = p - .5;
      const pulse = Math.sin(Math.PI * p);
      ctx.globalAlpha = pulse * pulse * .84;
      ctx.drawImage(image, x - rx + dx * drift * 1.48, y - ry + dy * drift * 1.48);
    }
    ctx.globalAlpha = 1;
  }

  function drawCurrents(ctx, paths, clock, stage) {
    const falls = stage === 'stormwatch';
    const lake = stage === 'briarwater';
    ctx.lineCap = 'round';
    for (const [index, { sections, length }] of paths.entries()) {
      const falling = falls && index < 2;
      const speed = falling ? 62 : lake ? 32 : 70;
      const count = Math.max(2, Math.round(length / (falling ? 22 : lake ? 53 : 47)));
      for (let i = 0; i < count; i++) {
        const p = (clock * speed / length + i / count + index * .19) % 1;
        const distance = p * length;
        const segment = sections.find(part => distance <= part.start + part.span);
        const blend = (distance - segment.start) / segment.span;
        const x = segment.x + segment.dx * blend;
        const y = segment.y + segment.dy * blend;
        const size = falling ? 9 : lake ? 14 : 11;
        // Rapids run down the fall. Pool and river foam spreads across the current.
        const ax = falling ? -size * .31 : size;
        const ay = falling ? size : -size * .10;
        ctx.globalAlpha = Math.min(1, p * 8, (1 - p) * 8) * (.57 + .23 * Math.sin(clock * 2.1 + i * 2.37));
        ctx.strokeStyle = falling ? '#e4fbfa' : '#aff0e7';
        ctx.lineWidth = falling ? 3.4 : 2.85;
        ctx.beginPath();
        ctx.moveTo(x - ax, y - ay + 1);
        ctx.quadraticCurveTo(x - 1, y - (falling ? 0 : 3.5), x + ax, y + ay);
        ctx.stroke();
        ctx.globalAlpha *= .5;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(x - ax * .38 - 3, y - ay * .38 + 4);
        ctx.quadraticCurveTo(x - 2, y + 2.4, x + ax * .68, y + ay * .68 + 4);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function radialSprite(color) {
    const paint = surface(48, 48);
    const fade = paint.createRadialGradient(24, 24, 0, 24, 24, 24);
    fade.addColorStop(0, color);
    fade.addColorStop(1, '#0000');
    paint.fillStyle = fade;
    paint.fillRect(0, 0, 48, 48);
    return paint.canvas;
  }

  let dust;
  let glow;
  function drawQuarryDust(ctx, clock) {
    dust ??= radialSprite('#e9bf80');
    const drifts = [[77, 139, 82, 30], [578, 106, 68, 15], [100, 604, 102, 19], [950, 471, 93, 21]];
    drifts.forEach(([x, y, rx, ry], index) => {
      const p = (clock * .17 + index * .38) % 1;
      ctx.globalAlpha = Math.sin(Math.PI * p) ** 2 * .16;
      ctx.drawImage(dust, x + p * 53 - rx, y - p * 9 - ry, rx * 2, ry * 2);
    });
    ctx.globalAlpha = 1;
  }

  function drawPennant(ctx, design, clock) {
    const { x, mount, top, direction, cloth, trim } = design;
    const phase = clock * tau / 2.1;
    ctx.save();
    ctx.translate(x, top);
    ctx.strokeStyle = '#2b251e';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, mount - top);
    ctx.stroke();
    ctx.strokeStyle = '#a48c5f';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#d8ae67';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, tau);
    ctx.fill();
    ctx.scale(direction, 1);

    const length = 152 + 11 * Math.sin(phase - .8);
    const segments = 16;
    const sections = Array.from({ length: segments + 1 }, (_, index) => {
      const p = index / segments;
      const fold = p ** 1.34 * (32 * Math.sin(phase - p * 6.1) + 8 * Math.sin(phase * 2 - p * 3));
      const thickness = (41 - p * 18) * (1 + .14 * Math.sin(phase - p * 6.1));
      return { x: p * length, high: 10 + fold, low: 10 + fold + thickness };
    });
    const tip = sections.at(-1);
    const notch = sections.at(-3);
    const notchY = (notch.high + notch.low) / 2 + 1;
    ctx.beginPath();
    ctx.moveTo(0, sections[0].high);
    for (const point of sections.slice(1)) ctx.lineTo(point.x, point.high);
    ctx.lineTo(notch.x, notchY);
    ctx.lineTo(tip.x, tip.low);
    for (let i = sections.length - 2; i >= 0; i--) ctx.lineTo(sections[i].x, sections[i].low);
    ctx.closePath();
    ctx.fillStyle = cloth[1];
    ctx.fill();
    ctx.strokeStyle = '#49301f';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.clip();
    for (let i = 0; i < segments; i++) {
      const left = sections[i];
      const right = sections[i + 1];
      const shade = .5 + .5 * Math.cos(phase - i / segments * 6.1);
      ctx.globalAlpha = Math.abs(shade - .5) * 1.75;
      ctx.fillStyle = shade < .5 ? cloth[0] : cloth[2];
      ctx.fillRect(left.x, Math.min(left.high, right.high) - 2, right.x - left.x + .7,
        Math.max(left.low, right.low) - Math.min(left.high, right.high) + 4);
    }
    ctx.globalAlpha = .84;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3.9;
    ctx.beginPath();
    ctx.moveTo(0, sections[0].high + 4);
    for (const point of sections.slice(1)) ctx.lineTo(point.x, point.high + 4);
    ctx.stroke();
    ctx.restore();
  }

  function drawKeep(ctx, ambience, clock, reducedMotion) {
    const { stage, keep } = ambience;
    if (!keep) return;
    ctx.save();
    ctx.translate(keep.x, keep.y);
    ctx.scale(keep.scale, keep.scale);
    if (keep.flagSheet) drawFlag(ctx, keep, clock, reducedMotion);
    else drawPennant(ctx, pennants[stage], reducedMotion ? 0 : clock);
    if (reducedMotion) {
      ctx.restore();
      return;
    }
    if (stage === 'ashglass') {
      ctx.fillStyle = '#ffd48a';
      banners.forEach(([x, y, rx, ry], index) => {
        const fold = Math.sin(clock * 2.9 - index * .91);
        ctx.globalAlpha = .16 + fold * .11;
        ctx.beginPath();
        ctx.ellipse(x + fold * rx * .44, y, 1.6, ry, -.11, 0, tau);
        ctx.fill();
      });
    } else {
      glow ??= radialSprite('#ffbb59');
      (lightPoints[stage] || []).forEach(([x, y, radius], index) => {
        const flicker = Math.sin(clock * 5.2 + index * 1.8) * .13 + Math.sin(clock * 9.1 + index) * .09;
        ctx.globalAlpha = .24 + flicker;
        ctx.drawImage(glow, x - radius, y - radius * 1.4, radius * 2, radius * 2.8);
      });
    }
    ctx.restore();
  }

  function draw(ctx, ambience, clock, reducedMotion) {
    ctx.save();
    const { stage, water: patches, currents: paths, meadow: grass } = ambience;
    if (!reducedMotion) {
      drawWater(ctx, patches, clock, stage);
      drawCurrents(ctx, paths, clock, stage);
      if (stage === 'emberglass') drawQuarryDust(ctx, clock);
    }
    drawGrass(ctx, grass, stage, reducedMotion ? 0 : clock);
    drawKeep(ctx, ambience, clock, reducedMotion);
    ctx.restore();
  }

  return { prepare, keepPlate, draw };
})();
