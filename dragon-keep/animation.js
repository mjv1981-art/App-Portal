'use strict';

const battleAnimation = (() => {
  const { position } = battlefield;
  const sheets = new Map();
  const directory = 'assets/animation/';
  const enemyArt = {
    skitter: { width: 49, stride: 43, shadow: 15, side: 'skitter-side', depth: 'skitter-depth' },
    rushling: { width: 35, stride: 31, shadow: 11, side: 'rushling-side', depth: 'rushling-depth' },
    brambleguard: { width: 53, stride: 46, shadow: 17, side: 'brambleguard-side', depth: 'brambleguard-depth' },
    wardbearer: { width: 54, stride: 47, shadow: 18, side: 'wardbearer-side', depth: 'wardbearer-depth' },
    cragback: { width: 67, stride: 53, shadow: 23, side: 'cragback-side', depth: 'cragback-depth-v2' }
  };
  // Each frame lists its crop (x, y, width, height) then its ground anchor within the crop.
  const registration = {
    'skitter-side': {
      referenceWidth: 194,
      frames: [
        [49, 82, 204, 157, 104, 151], [348, 87, 204, 152, 104, 146],
        [647, 79, 197, 160, 100, 152], [953, 72, 186, 167, 88, 159],
        [60, 361, 184, 161, 86, 152], [361, 369, 190, 151, 87, 144],
        [660, 368, 188, 153, 88, 144], [949, 365, 204, 159, 100, 151],
        [58, 635, 187, 168, 85, 160], [348, 629, 189, 167, 83, 161],
        [644, 651, 202, 153, 102, 146], [934, 654, 228, 149, 112, 142],
        [52, 914, 185, 169, 92, 159], [348, 938, 198, 142, 96, 137],
        [649, 952, 210, 127, 95, 123], [943, 967, 217, 114, 100, 109]
      ]
    },
    'cragback-side': {
      referenceWidth: 255,
      frames: [
        [17, 3, 266, 252, 130, 247], [319, 15, 263, 240, 125, 235],
        [630, 8, 249, 238, 116, 232], [922, 2, 264, 249, 127, 242],
        [24, 284, 273, 248, 131, 242], [332, 300, 256, 232, 117, 227],
        [635, 284, 246, 248, 116, 241], [926, 284, 253, 249, 123, 242],
        [28, 568, 270, 235, 122, 228], [326, 576, 260, 224, 120, 218],
        [627, 563, 250, 238, 118, 234], [906, 579, 284, 221, 140, 216],
        [28, 837, 256, 240, 122, 234], [322, 861, 250, 217, 125, 212],
        [608, 912, 274, 167, 137, 161], [900, 931, 297, 145, 146, 140]
      ]
    },
    'skitter-depth': {
      referenceWidth: 189,
      frames: [
        [47, 65, 199, 185, 102, 178], [349, 73, 202, 177, 101, 171], [654, 60, 193, 189, 96, 182],
        [52, 357, 188, 193, 98, 187], [350, 367, 196, 184, 100, 177], [652, 366, 195, 185, 97, 177],
        [43, 658, 194, 192, 103, 185], [349, 668, 194, 182, 98, 176], [656, 658, 186, 192, 93, 185],
        [57, 958, 181, 193, 91, 187], [354, 974, 187, 176, 94, 171], [655, 970, 189, 181, 94, 175]
      ]
    },
    'cragback-depth-v2': {
      referenceWidth: 242,
      frames: [
        [29, 13, 249, 262, 122, 257], [329, 13, 248, 262, 121, 257],
        [627, 13, 247, 262, 122, 257], [25, 314, 249, 263, 123, 258],
        [328, 314, 247, 263, 122, 258], [629, 314, 251, 263, 122, 258],
        // Begin the rear stride on the right boot, then pass onto the left.
        [27, 918, 246, 256, 125, 252], [22, 618, 249, 257, 126, 252],
        [327, 618, 245, 247, 125, 242], [628, 618, 250, 253, 125, 249],
        [325, 919, 251, 256, 128, 252], [627, 919, 249, 257, 128, 253]
      ]
    },
    'brambleguard-side': {
      referenceWidth: 211,
      frames: [
        [31, 7, 199, 214, 100, 209], [319, 10, 198, 210, 97, 205],
        [594, 8, 197, 210, 94, 205], [850, 6, 223, 212, 109, 207],
        [26, 264, 222, 214, 111, 209], [317, 265, 193, 217, 97, 212],
        [595, 263, 192, 217, 95, 212], [853, 266, 202, 215, 100, 210],
        [23, 522, 227, 214, 112, 209], [313, 537, 174, 196, 83, 191],
        [577, 519, 215, 217, 99, 212], [833, 541, 256, 195, 99, 190],
        [37, 786, 203, 203, 98, 198], [309, 807, 204, 177, 87, 172],
        [563, 839, 240, 145, 110, 140], [838, 878, 251, 106, 119, 101]
      ]
    },
    'brambleguard-depth': {
      referenceWidth: 185,
      frames: [
        [50, 7, 189, 247, 95, 242], [312, 6, 203, 245, 103, 240], [588, 6, 196, 245, 99, 240],
        [51, 283, 190, 246, 96, 241], [315, 280, 197, 249, 99, 244], [592, 278, 196, 251, 98, 246],
        [38, 556, 196, 249, 99, 244], [308, 556, 202, 247, 102, 242], [592, 554, 200, 250, 100, 245],
        [40, 831, 197, 248, 99, 243], [313, 831, 205, 248, 103, 243], [587, 831, 192, 247, 97, 242]
      ]
    },
    'wardbearer-side': {
      referenceWidth: 208,
      frames: [
        [32, 16, 187, 215, 94, 210], [310, 19, 185, 213, 92, 208],
        [591, 16, 187, 210, 92, 205], [874, 14, 185, 218, 91, 213],
        [46, 276, 183, 214, 91, 209], [321, 278, 182, 213, 90, 208],
        [597, 276, 183, 211, 91, 206], [879, 278, 176, 212, 87, 207],
        [28, 530, 199, 222, 101, 217], [321, 547, 184, 203, 88, 198],
        [556, 526, 208, 224, 104, 219], [844, 552, 231, 198, 111, 193],
        [32, 799, 198, 202, 99, 197], [294, 819, 212, 182, 106, 177],
        [536, 852, 250, 150, 125, 145], [805, 877, 266, 125, 133, 120]
      ]
    },
    'wardbearer-depth': {
      referenceWidth: 188,
      frames: [
        [30, 12, 212, 234, 105, 229], [305, 11, 211, 236, 105, 231], [584, 11, 207, 236, 104, 231],
        [30, 287, 211, 235, 105, 230], [306, 287, 210, 233, 105, 228], [584, 287, 207, 232, 104, 227],
        [37, 562, 205, 233, 102, 228], [312, 562, 204, 232, 103, 227], [587, 562, 203, 233, 103, 228],
        [37, 838, 205, 234, 102, 229], [312, 838, 204, 233, 102, 228], [587, 838, 203, 233, 103, 228]
      ]
    },
    lightning: {
      referenceWidth: 302,
      frames: [
        [39, 60, 281, 368, 146, 363], [399, 60, 280, 368, 146, 363],
        [759, 60, 280, 368, 145, 363], [1118, 60, 281, 368, 146, 363]
      ]
    },
    'towers-alpha': {
      referenceWidths: [217, 212],
      frames: [
        [36, 37, 224, 250, 112, 243], [336, 28, 224, 259, 112, 252],
        [636, 32, 224, 255, 112, 248], [936, 37, 224, 250, 112, 243],
        [41, 313, 219, 263, 109, 257], [341, 313, 219, 263, 109, 257],
        [641, 313, 219, 263, 109, 257], [941, 313, 219, 263, 109, 257]
      ]
    }
  };

  const hitDuration = .19;
  const defeatDuration = .51;
  const strikeDuration = .29;
  const towerPrep = .17;

  function load() {
    for (const [file, registered] of Object.entries(registration)) {
      if (sheets.has(file)) continue;
      const sheet = { ...registered };
      const image = new Image();
      image.onload = () => {
        if (sheet.frames.every(([x, y, width, height]) => x + width <= image.naturalWidth && y + height <= image.naturalHeight)) {
          sheet.image = image;
          if (file.startsWith('skitter-')) {
            const tinted = document.createElement('canvas');
            tinted.width = image.naturalWidth;
            tinted.height = image.naturalHeight;
            const ctx = tinted.getContext('2d');
            ctx.filter = 'hue-rotate(190deg) saturate(1.25) brightness(1.18)';
            ctx.drawImage(image, 0, 0);
            sheets.set(file.replace('skitter', 'rushling'), { ...sheet, image: tinted });
          }
        }
      };
      image.src = directory + file + '.png';
      sheets.set(file, sheet);
    }
  }

  function paint(ctx, sheet, frame, x, y, scale, flip = false, opacity = 1) {
    const [left, top, width, height, anchorX, anchorY] = sheet.frames[frame];
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.globalAlpha *= opacity;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet.image, left, top, width, height,
      -anchorX * scale, -anchorY * scale, width * scale, height * scale);
    ctx.restore();
  }

  function facing(enemy) {
    const [x1, y1] = position(enemy.trail, enemy.distance - 16);
    const [x2, y2] = position(enemy.trail, enemy.distance + 16);
    const pitch = (y2 - y1) / Math.hypot(x2 - x1, y2 - y1);
    return {
      left: x2 < x1,
      toward: y2 > y1,
      depth: Math.max(0, Math.min(1, (Math.abs(pitch) - .49) / .10))
    };
  }

  function hasEnemy(type) {
    return Boolean(sheets.get(enemyArt[type]?.side)?.image);
  }

  function drawEnemy(ctx, enemy, clock, action) {
    const art = enemyArt[enemy.type];
    const { width, stride, shadow } = art;
    const side = sheets.get(art.side);
    const depth = sheets.get(art.depth);
    const sideScale = width / side.referenceWidth;
    const { left, toward, depth: depthWeight } = facing(enemy);
    const phase = enemy.distance % stride / stride;
    let sideFrame = Math.floor(phase * 8);
    let opacity = 1;
    const age = action ? clock - action.started : 0;
    const hitAge = clock - (enemy.hitAt ?? -Infinity);
    if (action?.type === 'defeat') {
      sideFrame = 12 + Math.min(3, Math.floor(age / defeatDuration * 4));
      opacity = Math.min(1, (defeatDuration - age) / .1);
    } else if (action?.type === 'strike') {
      sideFrame = 11;
      opacity = Math.min(1, (strikeDuration - age) / .08);
    } else if (enemy.remaining <= enemy.stats.speed * .17) {
      sideFrame = 10;
    } else if (hitAge < hitDuration) {
      sideFrame = 8 + Number(hitAge >= hitDuration / 2);
    }

    ctx.save();
    ctx.globalAlpha *= Math.max(0, opacity);
    battlefield.ellipse(ctx, enemy.x, enemy.y + 3, shadow, 5, '#25221e83');
    const useDepth = sideFrame < 8 && depth?.image && depthWeight > 0;
    if (useDepth) {
      const depthFrame = Math.floor(phase * 6) + (toward ? 0 : 6);
      const depthScale = width * .80 / depth.referenceWidth;
      paint(ctx, depth, depthFrame, enemy.x, enemy.y, depthScale, false, depthWeight);
    }
    if (!useDepth || depthWeight < 1) {
      paint(ctx, side, sideFrame, enemy.x, enemy.y, sideScale, left, useDepth ? 1 - depthWeight : 1);
    }
    ctx.restore();
  }

  const ballistaSheet = new Image();
  ballistaSheet.src = 'assets/animation/ballista-aim.png';

  function drawBallista(ctx, tower, clock, preparing) {
    const shotAge = clock - (tower.firedAt ?? -Infinity);
    const aiming = tower.aim ?? 0;
    const elapsed = Math.min(.065, Math.max(0, clock - (ctx.lastAimAt ?? clock)));
    ctx.lastAimAt = clock;
    const current = ctx.heading ?? 0;
    const difference = Math.atan2(Math.sin(aiming - current), Math.cos(aiming - current));
    ctx.heading = shotAge < .24 ? aiming : current + Math.sign(difference) * Math.min(Math.abs(difference), elapsed * 6);
    const sector = Math.PI / 4;
    const heading = (Math.round(ctx.heading / sector) + 8) % 8;
    if (preparing && shotAge >= .24) ctx.drawStarted ??= clock;
    else ctx.drawStarted = undefined;
    const kick = shotAge < .22 ? Math.round(9 * (1 - shotAge / .22)) : 0;
    const draw = ctx.drawStarted === undefined ? 0 : Math.min(3, Math.round((clock - ctx.drawStarted) * 18));
    if (ctx.pose === heading && ctx.kick === kick && ctx.draw === draw && ctx.ballistaReady) return;

    const cell = Math.floor(ballistaSheet.naturalWidth / 4);
    const rowHeight = Math.floor(ballistaSheet.naturalHeight / 2);
    const sx = Math.round(heading % 4 * ballistaSheet.naturalWidth / 4);
    const sy = Math.round(Math.floor(heading / 4) * ballistaSheet.naturalHeight / 2);
    const { width, height } = ctx.canvas;
    const scale = Math.min(width / cell, height / rowHeight) * .97;
    const x = (width - cell * scale) / 2;
    const y = height * 45 / 48 - rowHeight * scale * .95;
    const deck = 214;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(ballistaSheet, sx, sy + deck, cell, rowHeight - deck, x, y + deck * scale, cell * scale, (rowHeight - deck) * scale);
    const angle = heading * sector;
    const travel = kick + draw;
    ctx.drawImage(ballistaSheet, sx, sy, cell, deck, x - Math.cos(angle) * travel, y - Math.sin(angle) * travel * .55, cell * scale, deck * scale);
    ctx.pose = heading;
    ctx.kick = kick;
    ctx.draw = draw;
    ctx.ballistaReady = true;
  }

  function drawTower(ctx, tower, clock, preparing) {
    if (tower.type === 'ballista' && ballistaSheet.naturalWidth) {
      drawBallista(ctx, tower, clock, preparing);
      return;
    }
    const lightning = tower.type === 'lightning';
    const sheet = sheets.get(lightning ? 'lightning' : 'towers-alpha');
    if (!sheet?.image) return;
    const age = clock - (tower.firedAt ?? -Infinity);
    const frame = age < .115 ? 2 : age < .24 ? 3 : preparing ? 1 : 0;
    const offset = tower.type === 'frost' ? 4 : 0;
    const aim = tower.type === 'ballista' ? Math.round((tower.aim ?? -.2) * 24) / 24 : null;
    if (ctx.pose !== frame || ctx.aim !== aim) {
      const { width, height } = ctx.canvas;
      const scale = width * .74 / (lightning ? sheet.referenceWidth : sheet.referenceWidths[offset / 4]);
      ctx.clearRect(0, 0, width, height);
      const x = width / 2;
      const y = height * 45 / 48;
      if (aim === null) {
        paint(ctx, sheet, frame + offset, x, y, scale);
      } else {
        const pivot = height / 3;
        const left = Math.cos(aim) < 0;
        const facing = left ? Math.atan2(-Math.sin(aim), -Math.cos(aim)) : aim;
        const tilt = Math.max(-.6, Math.min(.6, facing + (left ? -.2 : .2)));
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, pivot, width, height - pivot);
        ctx.clip();
        paint(ctx, sheet, frame, x, y, scale);
        ctx.restore();
        ctx.save();
        ctx.translate(x, pivot);
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.rect(-width / 2, -height, width, height + 3);
        ctx.clip();
        paint(ctx, sheet, frame, 0, y - pivot, scale, left);
        ctx.restore();
      }
      ctx.pose = frame;
      ctx.aim = aim;
    }
  }

  return { load, hasEnemy, drawEnemy, drawTower, defeatDuration, strikeDuration, towerPrep };
})();
