'use strict';

const campaignArt = (() => {
  const wideSites = [[106, 115], [222, 219], [337, 166], [429, 102]];
  const tallSites = [[70, 87], [172, 151], [76, 218], [171, 275]];

  function painter(canvas, width, height) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    function box(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    }
    function shape(points, color) {
      ctx.beginPath();
      points.forEach(([x, y], index) => index ? ctx.lineTo(Math.round(x), Math.round(y)) : ctx.moveTo(Math.round(x), Math.round(y)));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    function oval(x, y, width, height, color) {
      for (let dy = -height; dy <= height; dy++) {
        const half = Math.round(width * Math.sqrt(1 - (dy / height) ** 2));
        box(x - half, y + dy, half * 2 + 1, 1, color);
      }
    }
    function line(points, width, color) {
      ctx.beginPath();
      points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    return { box, shape, oval, line };
  }

  function randomSequence() {
    let seed = 351279;
    return () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function pine({ box, shape, oval }, x, y, height, shades) {
    const [dark, mid, light] = shades;
    const w = Math.max(2, Math.round(height * .29));
    oval(x + 2, y, w + 2, 2, '#1b2b2999');
    box(x - 1, y - 5, 2, 6, '#463e31');
    shape([[x, y - height], [x + w - 1, y - height * .4], [x + w - 3, y - height * .43], [x + w + 1, y - 3], [x + 2, y - 2], [x - w, y - 3], [x - w + 3, y - 8], [x - w + 1, y - 8]], dark);
    shape([[x, y - height], [x + 1, y - 5], [x - w, y - 3], [x - w + 3, y - 8], [x - w + 1, y - 8]], mid);
    box(x - w + 2, y - 5, 3, 1, light);
  }

  function peak({ shape }, x, y, width, height, shades) {
    const [mid, dark, cap, shade] = shades;
    shape([[x - width, y], [x - width * .72, y - height * .42], [x - width * .48, y - height * .54], [x, y - height], [x + width * .48, y - height * .46], [x + width, y]], mid);
    shape([[x, y - height], [x + width * .48, y - height * .46], [x + width, y], [x + width * .18, y], [x - width * .08, y - height * .46], [x + width * .11, y - height * .56]], dark);
    shape([[x - width * .49, y - height * .53], [x, y - height], [x + width * .42, y - height * .50], [x + width * .14, y - height * .60], [x + width * .04, y - height * .50], [x - width * .17, y - height * .69]], cap);
    shape([[x, y - height], [x + width * .42, y - height * .50], [x + width * .14, y - height * .60], [x + width * .04, y - height * .50], [x + width * .11, y - height * .56]], shade);
  }

  const forest = ['#203c34', '#395741', '#537355'];
  const marsh = ['#2b4439', '#62794b', '#899454'];
  const stone = ['#978872', '#615b53', '#b8a389', '#553f37'];
  const ice = ['#8b9ba7', '#4b606f', '#b9c9c4', '#445460'];

  function tower({ box, shape }, x, y, w, h, shades, roof) {
    const [front, side, trim, shade] = shades;
    box(x - w / 2, y - h, w, h, front);
    box(x + w * .16, y - h, w * .35, h, side);
    for (let dy = h - 6; dy > 4; dy -= 7) {
      box(x - w / 2 + 2, y - dy, w * .31, 1, trim);
      box(x + w * .22, y - dy + 3, w * .22, 1, shade);
    }
    box(x - 2, y - h + 6, 4, 7, '#21272a');
    box(x - 1, y - h + 7, 2, 4, '#ffd188');
    if (roof) {
      shape([[x - w / 2 - 3, y - h + 1], [x, y - h - w * .79], [x + w / 2 + 3, y - h + 1]], roof[0]);
      shape([[x, y - h - w * .79], [x + w / 2 + 3, y - h + 1], [x + 1, y - h + 1]], roof[1]);
      box(x, y - h - w * .79 - 6, 1, 6, trim);
      box(x + 1, y - h - w * .79 - 6, 6, 3, '#bf7758');
      return;
    }
    box(x - w / 2 - 2, y - h - 2, w + 4, 4, front);
    for (let step = 0; step < w; step += 5) box(x - w / 2 - 2 + step, y - h - 5, 3, 4, trim);
  }

  function keep(p, x, y) {
    const { box, shape } = p;
    const wall = ['#a38c77', '#6b6870', '#ceb194', '#534c57'];
    const roof = ['#964f49', '#593b4b'];
    tower(p, x + 22, y - 7, 15, 36, wall, roof);
    tower(p, x - 15, y - 6, 19, 42, wall, roof);
    tower(p, x + 1, y - 4, 21, 56, wall, roof);
    box(x - 35, y - 19, 69, 23, wall[0]);
    box(x + 19, y - 19, 15, 22, wall[1]);
    box(x - 35, y - 19, 69, 3, wall[2]);
    for (let step = -34; step < 33; step += 7) box(x + step, y - 22, 4, 4, wall[2]);
    for (let step = -29; step < 31; step += 6) box(x + step, y - 10 + (step % 4), 3, 1, wall[1]);
    shape([[x - 7, y + 3], [x - 7, y - 8], [x - 4, y - 12], [x + 3, y - 12], [x + 7, y - 8], [x + 7, y + 3]], '#302b38');
    box(x - 4, y - 7, 1, 8, '#bb8957');
    tower(p, x - 31, y + 3, 14, 31, wall, roof);
    tower(p, x + 31, y + 3, 15, 27, wall, roof);
  }

  function drawTitle(canvas, tall) {
    const [width, height] = tall ? [250, 400] : [480, 256];
    const p = painter(canvas, width, height);
    const { box, shape, oval } = p;
    const random = randomSequence();
    const x = tall ? 130 : 322;
    const horizon = tall ? 322 : 188;
    const sky = ['#202839', '#2d3545', '#423c4d', '#59444f', '#795451', '#9a6154', '#b3745d', '#cf9470', '#e0a77b'];
    sky.forEach((color, index) => {
      const top = Math.round(horizon * (index / sky.length) ** .55);
      const bottom = Math.round(horizon * ((index + 1) / sky.length) ** .55);
      box(0, top, width, bottom - top, color);
    });
    const moonY = horizon - (tall ? 91 : 103);
    oval(x + 26, moonY, 45, 45, '#e8b27e45');
    oval(x + 26, moonY, 38, 38, '#f4c98a70');
    oval(x + 26, moonY, 34, 34, '#ffdfa4');
    for (let index = 0; index < 130; index++) {
      const sx = random() * width;
      const sy = random() * (horizon - 18);
      if (Math.hypot(sx - x - 26, sy - moonY) > 44) box(sx, sy, 1 + Number(index % 13 === 0), 1, '#ffdfa568');
    }
    for (let index = 0; index < 52; index++) {
      const sx = random() * width;
      const sy = moonY - 50 + random() * 95;
      box(sx, sy, 8 + random() * 36, 1 + (index % 3), index % 2 ? '#f8c98938' : '#553d5228');
    }
    const dragonY = horizon - 125;
    shape([[x - 45, dragonY + 11], [x - 50, dragonY + 8], [x - 56, dragonY + 9], [x - 52, dragonY + 4], [x - 48, dragonY + 4], [x - 50, dragonY], [x - 46, dragonY + 2], [x - 40, dragonY + 5], [x - 34, dragonY + 2], [x - 23, dragonY - 15], [x - 30, dragonY - 22], [x - 11, dragonY - 20], [x + 7, dragonY - 27], [x + 2, dragonY - 16], [x + 18, dragonY - 9], [x + 1, dragonY - 8], [x - 5, dragonY - 2], [x - 1, dragonY + 3], [x - 15, dragonY + 3], [x - 24, dragonY + 9], [x - 7, dragonY + 15], [x + 17, dragonY + 12], [x + 34, dragonY + 1], [x + 28, dragonY + 11], [x + 14, dragonY + 17], [x - 7, dragonY + 19], [x - 30, dragonY + 14], [x - 39, dragonY + 12], [x - 36, dragonY + 16], [x - 43, dragonY + 14]], '#292533');
    shape([[x - 29, dragonY - 2], [x - 32, dragonY - 11], [x - 47, dragonY - 22], [x - 59, dragonY - 22], [x - 50, dragonY - 15], [x - 51, dragonY - 10], [x - 42, dragonY - 10], [x - 35, dragonY]], '#3e3041');
    shape([[x - 28, dragonY + 6], [x - 18, dragonY - 12], [x + 4, dragonY - 23], [x - 8, dragonY - 12], [x - 18, dragonY + 3]], '#654653');

    for (let i = -1; i <= 8; i++) {
      peak(p, i * width / 7 + random() * 20, horizon - 11, 62, 30 + random() * 42, ['#61555e', '#4f4e5b', '#a18a84', '#826f76']);
    }
    shape([[0, horizon - 38], [width * .12, horizon - 32], [width * .26, horizon - 19], [width * .38, horizon - 28], [width * .47, horizon - 23], [width * .57, horizon - 6], [width, horizon - 16], [width, height], [0, height]], '#2d454c');
    box(0, horizon + 5, width, height - horizon, '#243c42');
    for (let index = 0; index < 210; index++) {
      const sy = horizon + random() * (height - horizon);
      const sx = x + (random() - .5) * (90 + (sy - horizon) * 5);
      const middle = Math.abs(sx - x - 19) < 52;
      box(sx, sy, 2 + random() * (sy - horizon + 4) * .45, 1, middle ? '#a97c6658' : '#86a9a842');
    }
    shape([[x - 92, horizon], [x - 66, horizon - 12], [x - 48, horizon - 13], [x - 29, horizon - 22], [x + 51, horizon - 20], [x + 69, horizon - 12], [x + 103, horizon - 9], [x + 115, horizon + 4], [x + 69, horizon + 12], [x - 48, horizon + 9]], '#273b35');
    shape([[x - 72, horizon], [x - 44, horizon - 6], [x - 25, horizon - 16], [x + 45, horizon - 15], [x + 70, horizon - 6], [x + 53, horizon + 2], [x - 33, horizon + 2]], '#53674c');
    keep(p, x, horizon - 14);
    for (let i = 0; i < 24; i++) {
      const tx = x + (random() - .5) * 190;
      if (Math.abs(tx - x) > 45) pine(p, tx, horizon + Math.round(random() * 7 - 5), 8 + random() * 17, forest);
    }
    shape([[0, height - 44], [width * .12, height - 32], [width * .23, height - 33], [width * .31, height - 13], [width * .42, height], [0, height]], '#152825');
    shape([[width, height - 46], [width * .91, height - 39], [width * .88, height - 21], [width * .76, height - 15], [width * .68, height], [width, height]], '#172b2a');
    for (let i = 0; i < 42; i++) {
      const tx = random() * width;
      const side = Math.min(tx, width - tx) / width;
      if (side < .23) pine(p, tx, height - 32 + side * 120 + random() * 8, 14 + random() * 37 * (1 - side * 3), ['#142624', '#243c32', '#3e5540']);
    }
  }

  function forestBridge(p, x, y) {
    const { box, shape } = p;
    for (const [dx, dy, h] of [[-25, -4, 21], [23, -8, 24], [-17, -8, 25], [32, -2, 17], [-30, 4, 14]]) {
      pine(p, x + dx, y + dy, h, forest);
    }
    shape([[x - 26, y - 1], [x - 15, y - 11], [x + 12, y - 11], [x + 27, y - 1], [x + 26, y + 4], [x + 8, y + 3], [x + 4, y - 2], [x - 6, y - 2], [x - 11, y + 4], [x - 26, y + 4]], '#665e52');
    shape([[x - 26, y - 2], [x - 14, y - 13], [x + 13, y - 13], [x + 27, y - 2], [x + 23, y], [x + 11, y - 8], [x - 13, y - 8], [x - 23, y]], '#c1ad88');
    for (let dx = -12; dx <= 12; dx += 6) box(x + dx, y - 8, 1, 3, '#554d46');
    tower(p, x + 15, y - 5, 10, 19, stone, ['#904b3e', '#603f3c']);
  }

  function reedMill(p, x, y) {
    const { box, shape, oval, line } = p;
    oval(x, y - 1, 37, 10, '#294d50');
    oval(x, y - 3, 34, 8, '#527a73');
    for (const [dx, dy] of [[-29, -5], [-24, 1], [15, 4], [29, -4], [26, 0], [-31, 3]]) {
      box(x + dx, y + dy - 6, 1, 7, '#9da761');
      box(x + dx + 2, y + dy - 3, 1, 5, '#758458');
      box(x + dx, y + dy - 7, 2, 2, '#b3a374');
    }
    box(x - 11, y - 18, 23, 15, '#8c714f');
    box(x + 4, y - 18, 8, 15, '#5c5741');
    shape([[x - 15, y - 17], [x - 4, y - 29], [x + 10, y - 29], [x + 17, y - 17]], '#a1844f');
    shape([[x - 4, y - 29], [x + 10, y - 29], [x + 17, y - 17], [x + 5, y - 17]], '#6e694b');
    box(x - 8, y - 14, 5, 5, '#f2c884');
    box(x - 12, y - 5, 24, 2, '#c3a66d');
    box(x - 10, y - 3, 2, 5, '#493e36');
    box(x + 9, y - 3, 2, 5, '#493e36');
    oval(x + 14, y - 5, 7, 7, '#493e36');
    oval(x + 14, y - 5, 5, 5, '#8e7651');
    line([[x + 14, y - 11], [x + 14, y + 1]], 1, '#c6a66b');
    line([[x + 9, y - 5], [x + 20, y - 5]], 1, '#c6a66b');
    box(x + 22, y + 5, 8, 1, '#9cae88');
    box(x - 24, y + 5, 9, 1, '#9cae88');
  }

  function emberQuarry(p, x, y) {
    const { box, shape, oval, line } = p;
    oval(x, y, 36, 9, '#463d37');
    shape([[x - 37, y], [x - 32, y - 20], [x - 22, y - 25], [x - 11, y - 17], [x - 11, y - 8], [x + 11, y - 8], [x + 12, y - 18], [x + 23, y - 25], [x + 34, y - 21], [x + 39, y]], '#a47052');
    shape([[x - 37, y], [x - 32, y - 20], [x - 22, y - 25], [x - 24, y - 12], [x - 14, y], [x + 14, y], [x + 23, y - 25], [x + 22, y - 10], [x + 34, y - 8], [x + 39, y]], '#704d43');
    line([[x - 31, y - 11], [x - 21, y - 13], [x - 11, y - 9]], 2, '#d49a64');
    line([[x + 13, y - 13], [x + 24, y - 17], [x + 34, y - 14]], 2, '#d49a64');
    box(x - 7, y - 20, 14, 18, '#554843');
    box(x - 9, y - 23, 18, 4, '#c29464');
    box(x - 3, y - 12, 6, 8, '#2c2c2e');
    box(x - 2, y - 10, 4, 5, '#ee9855');
    box(x - 1, y - 7, 2, 3, '#ffe3a3');
    for (const [dx, dy] of [[-20, -4], [11, -5], [25, 0], [-29, 0], [3, -27], [0, -33]]) {
      box(x + dx, y + dy, 2, 2, '#e5ab6e');
    }
  }

  function stormTower(p, x, y) {
    const { shape, box, line } = p;
    const snow = ['#7d8f97', '#526575', '#d3dfd4', '#a9bec1'];
    peak(p, x - 19, y - 2, 28, 39, snow);
    peak(p, x + 19, y - 3, 26, 51, snow);
    shape([[x - 35, y + 1], [x - 19, y - 8], [x - 6, y - 9], [x + 4, y - 20], [x + 17, y - 18], [x + 33, y - 10], [x + 35, y]], '#617580');
    line([[x - 20, y + 1], [x + 7, y - 3], [x - 6, y - 7], [x + 13, y - 12], [x + 5, y - 16]], 3, '#c1b296');
    tower(p, x + 3, y - 14, 13, 23, ice, ['#506f7d', '#324d60']);
    box(x + 3, y - 56, 1, 9, '#c0c8b7');
    shape([[x + 4, y - 55], [x + 15, y - 52], [x + 9, y - 49], [x + 4, y - 50]], '#b67555');
  }

  function compass({ box, shape }, x, y) {
    shape([[x, y - 15], [x + 3, y - 3], [x + 12, y], [x + 3, y + 3], [x, y + 12], [x - 3, y + 3], [x - 12, y], [x - 3, y - 3]], '#262e2a');
    shape([[x, y - 13], [x + 2, y - 2], [x, y], [x - 2, y - 2]], '#f0d391');
    shape([[x - 10, y], [x, y - 2], [x + 10, y], [x, y + 2]], '#c8ab72');
    shape([[x, y], [x + 2, y + 2], [x, y + 10], [x - 2, y + 2]], '#a88d5e');
    box(x - 2, y - 23, 1, 5, '#ecce88');
    box(x + 2, y - 23, 1, 5, '#ecce88');
    box(x - 1, y - 22, 1, 1, '#ecce88');
    box(x, y - 21, 1, 1, '#ecce88');
    box(x + 1, y - 20, 1, 1, '#ecce88');
  }

  function drawMap(canvas, tall, cleared) {
    const [width, height] = tall ? [250, 300] : [520, 268];
    const sites = tall ? tallSites : wideSites;
    const p = painter(canvas, width, height);
    const { box, shape, oval, line } = p;
    const random = randomSequence();
    box(0, 0, width, height, '#697656');

    const range = tall
      ? [[21, 31, 34, 34], [60, 18, 31, 30], [108, 32, 29, 34], [224, 257, 38, 50], [242, 239, 28, 46], [132, 266, 27, 36]]
      : [[16, 38, 50, 35], [69, 39, 45, 43], [120, 43, 41, 45], [174, 44, 43, 38], [251, 40, 71, 54], [357, 43, 60, 40], [440, 56, 60, 58], [502, 51, 55, 54]];
    const [erosion, marshBank, quarryBank] = tall ? [
      [[0, 39], [56, 19], [129, 43], [180, 108], [105, 136], [46, 125], [0, 146]],
      [[145, 68], [223, 66], [250, 134], [239, 180], [184, 199], [126, 173], [103, 120]],
      [[0, 166], [44, 147], [109, 155], [122, 205], [107, 228], [36, 254], [0, 240]]
    ] : [
      [[0, 38], [96, 23], [213, 59], [209, 116], [142, 153], [49, 150], [0, 169]],
      [[92, 173], [154, 150], [205, 160], [293, 182], [303, 268], [102, 268], [65, 234]],
      [[251, 92], [315, 79], [379, 95], [402, 158], [377, 209], [292, 179], [266, 137]]
    ];
    shape(erosion, '#526d4d');
    shape(marshBank, '#658066');
    shape(quarryBank, '#927558');
    shape(tall
      ? [[136, 213], [194, 185], [250, 177], [250, 300], [113, 300], [110, 270]]
      : [[367, 28], [520, 20], [520, 134], [478, 169], [415, 152], [393, 115]], '#738381');
    const palette = ['#aeb68728', '#172b302f', '#d3b5832e', '#d5d9af32', '#42594141'];
    for (let i = 0; i < width * height / 59; i++) {
      box(random() * width, random() * height, 1 + random() * 4, random() < .16 ? 2 : 1, palette[i % palette.length]);
    }
    for (const [x, y, w, h] of range) peak(p, x, y, w, h, ['#657775', '#4c605e', '#aebcb0', '#809399']);

    const uplands = tall ? [[30, 193], [124, 188], [214, 211], [196, 65], [143, 47]]
      : [[229, 69], [274, 125], [362, 86], [438, 150], [491, 160], [259, 241], [75, 182], [146, 227]];
    for (const [cx, cy] of uplands) {
      for (let step = 0; step < 6; step++) {
        const x = Math.round(cx + (random() - .5) * 34);
        const y = Math.round(cy + (random() - .5) * 22);
        const size = 2 + Math.round(random() * 6);
        oval(x + 2, y, size, 2, '#283a3459');
        shape([[x - size, y], [x - size * .5, y - size * .7], [x + 1, y - size], [x + size, y]], '#677067');
        shape([[x - size * .5, y - size * .7], [x + 1, y - size], [x + 2, y - size * .65], [x - 2, y - size * .35]], '#acaa8b');
      }
    }

    const river = tall
      ? [[89, -8], [107, 21], [98, 52], [93, 77], [103, 106], [119, 125], [141, 140], [145, 157], [154, 181], [128, 211], [109, 229], [108, 260], [83, 306]]
      : [[186, -8], [171, 26], [155, 50], [133, 70], [105, 94], [115, 121], [141, 146], [174, 171], [207, 188], [214, 208], [233, 230], [270, 272]];
    for (const [size, color] of [[18, '#435643'], [14, '#8a9c7a'], [11, '#31545b'], [8, '#417178']]) line(river, size, color);

    const [marshX, marshY] = sites[1];
    for (const [dx, dy, rx, ry] of [[-33, 13, 22, 8], [26, -45, 26, 11], [32, -14, 22, 7], [-21, -44, 15, 6], [26, 15, 20, 7]]) {
      oval(marshX + dx, marshY + dy, rx + 2, ry + 2, '#546448');
      oval(marshX + dx, marshY + dy, rx, ry, '#39666a');
      oval(marshX + dx, marshY + dy - 2, rx - 2, ry - 2, '#5c827b');
      box(marshX + dx - rx / 2, marshY + dy - 2, rx / 2, 1, '#a7ba9d');
      box(marshX + dx + 1, marshY + dy, rx / 3, 1, '#92ae95');
    }

    const bases = sites.map(([x, y]) => [x, y - (tall ? 24 : 21)]);
    const [ash, briar, ember, storm] = bases;
    const route = tall
      ? [ash, [43, 109], [62, 132], [119, 125], briar, [194, 163], [179, 178], [119, 175], ember, [66, 228], [108, 247], [137, 242], storm]
      : [ash, [72, 136], [88, 160], [137, 169], [174, 171], briar, [254, 221], [281, 206], [291, 176], ember, [367, 146], [374, 122], [391, 110], storm];
    for (const [size, color] of [[6, '#4b4b37'], [4, '#a08761'], [2, '#d4b785']]) line(route, size, color);

    const groves = tall
      ? [[33, 47, 32, 21, 70], [116, 88, 20, 23, 44], [45, 131, 30, 18, 43], [220, 157, 21, 23, 48], [21, 266, 21, 29, 58], [223, 268, 20, 16, 28]]
      : [[49, 86, 54, 28, 105], [161, 101, 38, 32, 86], [61, 216, 66, 38, 140], [184, 139, 46, 20, 81], [466, 195, 60, 34, 135], [323, 226, 65, 24, 106], [480, 81, 36, 20, 44]];
    const trees = [];
    for (const [cx, cy, rx, ry, count] of groves) {
      for (let i = 0; i < count; i++) {
        const angle = random() * Math.PI * 2;
        const radius = Math.sqrt(random());
        const x = cx + Math.cos(angle) * rx * radius;
        const y = cy + Math.sin(angle) * ry * radius;
        if (sites.some(([sx, sy]) => Math.hypot((sx - x) * .8, sy - y - 20) < 26)) continue;
        trees.push([x, y, 5 + random() * 11, i % 4 === 0 ? marsh : forest]);
      }
    }
    trees.sort((a, b) => a[1] - b[1]).forEach(tree => pine(p, ...tree));

    [forestBridge, reedMill, emberQuarry, stormTower].forEach((drawLandmark, index) => {
      const [x, base] = bases[index];
      drawLandmark(p, x, base);
      if (cleared[index]) {
        const flag = ['#254c3d', '#93cb97', '#e5edbd'];
        box(x - 29, base - 18, 1, 18, flag[0]);
        shape([[x - 28, base - 18], [x - 17, base - 18], [x - 14, base - 15], [x - 17, base - 12], [x - 28, base - 12]], flag[1]);
        box(x - 24, base - 16, 2, 2, flag[2]);
      }
    });

    compass(p, width - (tall ? 24 : 27), tall ? 35 : 33);
    return sites.map(([x, y]) => [x / width * 100, y / height * 100]);
  }

  return { drawTitle, drawMap };
})();
