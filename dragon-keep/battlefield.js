'use strict';

const battlefield = (() => {
  const width = 1080;
  const height = 660;
  const artDirectory = 'assets/battlefields/';
  const roadStyles = {
    ashglass: { seed: 23890, shoulder: '#403c2445', rim: '#8b79536b', tread: '#ac936cda', dust: '#ceae7e47', grain: ['#e1c2968f', '#62543c87', '#4e5e3d74'] },
    briarwater: { seed: 78433, shoulder: '#2c382c63', rim: '#69644c87', tread: '#958668e0', dust: '#b5a78438', grain: ['#c9b7998a', '#514739a3', '#5a624477'] },
    emberglass: { seed: 46078, shoulder: '#6d3f2d4d', rim: '#ab775c73', tread: '#bf9475d9', dust: '#f2bf8d42', grain: ['#e7bd967e', '#895f52a0', '#d59b6a7a'] },
    stormwatch: { seed: 57931, shoulder: '#36435058', rim: '#817f7c93', tread: '#a49c8de8', dust: '#d8cdc14a', grain: ['#f0e9db83', '#535e66a4', '#6f6c6487'] }
  };

  const fallbackKeep = loadImage('keep.png');
  const keepDesigns = {
    ashglass: { width: 218, gate: [.351, .767], art: loadImage('ashglass-keep.png') },
    briarwater: { width: 166, gate: [.508, .811], art: loadImage('briarwater-keep.png') },
    emberglass: { width: 218, gate: [.602, .824], shadowBase: .72, art: loadImage('emberglass-keep.png') },
    stormwatch: { width: 174, gate: [.317, .750], art: loadImage('stormwatch-keep.png') }
  };
  const scenery = Object.fromEntries(Object.keys(roadStyles).map(id => [id, loadImage(`${id}.jpg`)]));
  const groundLayers = new Map();
  const currentGround = new WeakMap();

  function loadImage(file) {
    const image = new Image();
    const asset = {};
    asset.ready = new Promise(resolve => {
      image.onload = () => {
        asset.image = image;
        resolve();
      };
      image.onerror = () => {
        asset.image = null;
        resolve();
      };
    });
    image.src = artDirectory + file;
    return asset;
  }

  function makeTrail(road, coordinates) {
    const path = [];
    for (let index = 0; index < coordinates.length - 1; index++) {
      const [p0, p1, p2, p3] = [-1, 0, 1, 2].map(offset => coordinates[Math.max(0, Math.min(index + offset, coordinates.length - 1))]);
      for (let step = 0; step < 16; step++) {
        const t = step / 16;
        path.push(p1.map((value, axis) => .5 * (
          2 * value + (-p0[axis] + p2[axis]) * t
          + (2 * p0[axis] - 5 * value + 4 * p2[axis] - p3[axis]) * t ** 2
          + (-p0[axis] + 3 * value - 3 * p2[axis] + p3[axis]) * t ** 3
        )));
      }
    }
    path.push(coordinates.at(-1));
    let length = 0;
    const distances = path.map(([x, y], index) => {
      if (index > 0) length += Math.hypot(x - path[index - 1][0], y - path[index - 1][1]);
      return length;
    });
    return { road, path, distances, length };
  }

  function makeTrails(stage) {
    return Object.fromEntries(Object.entries(stage.routes).map(([route, coordinates]) =>
      [route, makeTrail(stage.routeRoads?.[route] ?? route, coordinates)]
    ));
  }

  function position({ path, distances }, distance) {
    let first = 0;
    let last = path.length - 1;
    while (last - first > 1) {
      const middle = Math.floor((first + last) / 2);
      if (distances[middle] < distance) first = middle;
      else last = middle;
    }
    const t = Math.max(0, Math.min(1, (distance - distances[first]) / (distances[last] - distances[first])));
    return path[first].map((value, axis) => value + (path[last][axis] - value) * t);
  }

  function drawLine(ctx, coordinates, color, size) {
    ctx.beginPath();
    coordinates.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function polygon(ctx, coordinates, color) {
    ctx.beginPath();
    coordinates.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function ellipse(ctx, x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function seededRandom(seed) {
    return function random() {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function drawAshglass(ctx, trails, points) {
    const random = seededRandom(3842027);
    const ground = ctx.createLinearGradient(100, 0, 600, 660);
    ground.addColorStop(0, '#283d41');
    ground.addColorStop(.48, '#45563a');
    ground.addColorStop(1, '#343f33');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);

    const river = [[674, -10], [696, 35], [701, 76], [752, 122], [791, 183], [799, 238], [819, 300], [805, 355], [754, 409], [748, 468], [782, 516], [870, 552], [932, 601], [935, 677]];
    ctx.beginPath();
    ctx.moveTo(...river[0]);
    for (let index = 1; index < river.length - 1; index++) {
      const here = river[index];
      const next = river[index + 1];
      ctx.quadraticCurveTo(...here, (here[0] + next[0]) / 2, (here[1] + next[1]) / 2);
    }
    ctx.lineTo(...river.at(-1));
    ctx.lineCap = 'round';
    for (const [color, size] of [['#293c31', 92], ['#50625a', 74], ['#296169', 60], ['#2b5358', 46]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.stroke();
    }
    for (let index = 0; index < 90; index++) {
      const [x, y] = river[1 + Math.floor(random() * (river.length - 2))];
      const startX = x - 22 + random() * 44;
      const startY = y - 22 + random() * 44;
      drawLine(ctx, [[startX, startY], [startX + 3 + random() * 10, startY - 1]], '#a9c7b22e', 1);
    }

    const peaks = [[-40, 84, 62], [20, 69, 53], [80, 95, 72], [153, 73, 55], [220, 66, 58], [275, 58, 46], [332, 76, 59], [408, 65, 62], [463, 61, 47], [533, 88, 71], [608, 57, 45], [884, 90, 66], [956, 70, 53], [1015, 84, 68], [1080, 101, 56]];
    for (const [x, base, size] of peaks) {
      const top = base - size * 1.3;
      polygon(ctx, [[x - size, base + 26], [x - size * .36, top + 24], [x, top], [x + size, base + 15]], '#354c4d');
      polygon(ctx, [[x, top], [x + size, base + 15], [x + size * .1, base]], '#273d40');
      polygon(ctx, [[x - size * .36, top + 24], [x, top], [x + size * .31, top + 31], [x + 3, top + 22], [x - 4, top + 28]], '#879695');
      drawLine(ctx, [[x - size * .34, top + 32], [x - size * .5, base - 6]], '#596c69', 2);
    }

    const allTrailPoints = Object.values(trails).flatMap(trail => trail.path);
    const isClear = (x, y, clearance) => !allTrailPoints.some(([px, py]) => Math.hypot(px - x, py - y) < clearance)
      && !points.some(plot => Math.hypot(plot.x - x, plot.y - y) < clearance + 12)
      && !(x > 860 && y > 220 && y < 440);

    for (let index = 0; index < 8300; index++) {
      const x = random() * width;
      const y = 60 + random() * height;
      if (river.some(([px, py]) => Math.hypot(px - x, py - y) < 29)) continue;
      ctx.fillStyle = ['#a3af7934', '#718d542e', '#121f2439', '#ac8f5e28', '#111e1c29'][Math.floor(random() * 5)];
      ctx.fillRect(x, y, 1 + random() * 5, 1 + random() * 2);
    }

    const copses = [[104, 113, 125, 52, 86], [330, 62, 190, 43, 105], [584, 125, 145, 74, 60], [975, 136, 145, 74, 84], [44, 349, 55, 82, 40], [322, 308, 177, 45, 101], [557, 351, 86, 43, 39], [113, 570, 145, 76, 102], [499, 620, 220, 55, 113], [1002, 505, 130, 72, 83], [737, 569, 50, 64, 25]];
    const trees = [];
    for (const [cx, cy, rx, ry, count] of copses) {
      for (let index = 0; index < count; index++) {
        const angle = random() * Math.PI * 2;
        const radius = Math.sqrt(random());
        const x = cx + Math.cos(angle) * radius * rx;
        const y = cy + Math.sin(angle) * radius * ry;
        if (!isClear(x, y, 32) || river.some(([px, py]) => Math.hypot(px - x, py - y) < 54)) continue;
        trees.push([x, y, 10 + random() * 25, random()]);
      }
    }
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, y, treeHeight, tint] of trees) {
      ellipse(ctx, x + 3, y, treeHeight * .45, treeHeight * .19, '#192a2285');
      drawLine(ctx, [[x, y + 2], [x, y - treeHeight * .55]], '#514c38', 2);
      polygon(ctx, [[x - treeHeight * .4, y - 2], [x, y - treeHeight], [x + treeHeight * .39, y - 2]], tint < .45 ? '#2a4838' : '#294139');
      polygon(ctx, [[x - treeHeight * .39, y - 3], [x, y - treeHeight], [x + treeHeight * .08, y - 5]], tint < .45 ? '#46674a' : '#405f4a');
      drawLine(ctx, [[x - treeHeight * .18, y - treeHeight * .42], [x - treeHeight * .06, y - treeHeight * .65]], '#71845a72', 1);
    }

    for (const { path } of Object.values(trails)) drawLine(ctx, path, '#253327', 36);
    for (const { path } of Object.values(trails)) drawLine(ctx, path, '#71674d', 29);
    for (const { path } of Object.values(trails)) drawLine(ctx, path, '#9c8863', 22);
    for (const { path } of Object.values(trails)) drawLine(ctx, path, '#b39a70', 13);
    for (const { path } of Object.values(trails)) {
      for (let index = 8; index < path.length - 3; index += 2) {
        const [x, y] = path[index];
        const offset = (random() - .5) * 18;
        const size = random() * 2 + .6;
        ellipse(ctx, x, y + offset, size, size * .5, random() < .5 ? '#675d4d96' : '#d7bf8f8f');
      }
    }

    drawLine(ctx, [[784, 331], [846, 331]], '#493d34', 35);
    drawLine(ctx, [[784, 331], [846, 331]], '#ada183', 24);
    for (let x = 789; x <= 843; x += 8) {
      drawLine(ctx, [[x, 321], [x - 3, 341]], '#726d5e', 1.5);
    }
    for (const y of [316, 345]) drawLine(ctx, [[782, y], [850, y]], '#c4bc9e', 3);

    for (let index = 0; index < 150; index++) {
      const x = random() * width;
      const y = 65 + random() * (height - 65);
      if (!isClear(x, y, 23) || river.some(([px, py]) => Math.hypot(px - x, py - y) < 43)) continue;
      const size = 2 + random() * 9;
      ellipse(ctx, x + 2, y + 2, size + 2, size * .4, '#172c26a6');
      polygon(ctx, [[x - size, y], [x - size * .6, y - size * .7], [x + size * .25, y - size * .84], [x + size, y]], '#6a7366');
      drawLine(ctx, [[x - size * .57, y - size * .67], [x + size * .22, y - size * .8]], '#949b87', 1);
    }

    for (const [x, y] of [[144, 207], [526, 195], [113, 457], [533, 512], [713, 344], [907, 334]]) {
      ellipse(ctx, x, y + 7, 8, 3, '#233124');
      drawLine(ctx, [[x, y + 7], [x, y - 12]], '#4d4433', 3);
      polygon(ctx, [[x, y - 12], [x + 13, y - 13], [x + 16, y - 8], [x + 13, y - 4], [x, y - 4]], '#d5b27b');
    }

    finishGround(ctx);
  }

  function finishGround(ctx) {
    drawKeep(ctx);
    const vignette = ctx.createRadialGradient(530, 330, 220, 530, 330, 646);
    vignette.addColorStop(0, '#131d1700');
    vignette.addColorStop(1, '#13232396');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    for (const [x, y, sign] of [[19, 18, 1], [1061, 18, -1], [19, 642, 1], [1061, 642, -1]]) {
      const direction = y < height / 2 ? 1 : -1;
      drawLine(ctx, [[x, y + direction * 33], [x, y], [x + sign * 33, y]], '#e0c99689', 1.4);
      polygon(ctx, [[x + sign * 7, y + direction * 7], [x + sign * 13, y + direction * 7], [x + sign * 7, y + direction * 13]], '#dbbc79bd');
    }
  }

  const terrainStyles = {
    briarwater: {
      seed: 7649921, ground: ['#244349', '#45665a', '#293f38'],
      trail: ['#223b39', '#52685b', '#8a8669', '#ada883'],
      flecks: ['#bedeb433', '#101d233e', '#78ae943e', '#dcbe923a']
    },
    emberglass: {
      seed: 147008, ground: ['#503b34', '#75533c', '#422e2d'],
      trail: ['#352a29', '#7d5542', '#ab7955', '#ca986c'],
      flecks: ['#e5bd8538', '#38252552', '#e49c6045', '#221e2530']
    },
    stormwatch: {
      seed: 1904804, ground: ['#314151', '#5b6a73', '#394650'],
      trail: ['#303b48', '#626977', '#958977', '#bfb29a'],
      flecks: ['#d8e4e640', '#7596a343', '#242d4550', '#e4cfac2c']
    }
  };

  function drawPools(ctx, random) {
    const pools = [
      [[-100, 385], [38, 356], [122, 345], [220, 386], [300, 404], [371, 359], [449, 363], [506, 328]],
      [[542, -70], [667, 11], [743, 35], [813, 26], [903, 65], [981, 50], [1140, -17]],
      [[574, 716], [656, 607], [758, 580], [813, 579], [908, 529], [1024, 537], [1128, 521]]
    ];
    for (const [index, coordinates] of pools.entries()) {
      const { path } = makeTrail(null, coordinates);
      const size = [128, 113, 132][index];
      for (const [color, inset] of [['#314f4b', 0], ['#446d60', 15], ['#356e71', 32], ['#315961', 55]]) {
        drawLine(ctx, path, color, size - inset);
      }
      for (let mark = 0; mark < 105; mark++) {
        const [x, y] = path[Math.floor(random() * path.length)];
        const rx = x + (random() - .5) * (size - 36);
        const ry = y + (random() - .5) * (size - 36);
        drawLine(ctx, [[rx, ry], [rx + 3 + random() * 17, ry]], '#a7ded749', 1);
      }
    }
  }

  function drawRidges(ctx, ridges, palette) {
    for (const [x, y, size] of ridges) {
      const face = [[x - size, y + size * .4], [x - size * .46, y - size * .19], [x - size * .08, y - size * .72], [x + size * .29, y - size * .33], [x + size, y + size * .3], [x + size * .48, y + size * .64]];
      polygon(ctx, face, palette[0]);
      polygon(ctx, [face[2], face[3], face[4], face[5], [x, y + size * .32]], palette[1]);
      polygon(ctx, [face[2], [x + size * .38, y - size * .26], [x + size * .12, y - size * .35], [x - size * .08, y - size * .25], [x - size * .28, y - size * .43]], palette[2]);
      drawLine(ctx, [face[1], [x - size * .22, y - size * .26]], palette[2], 1.6);
    }
  }

  function drawRegionalGround(ctx, stage, trails) {
    const { seed, ground, trail, flecks } = terrainStyles[stage.id];
    const random = seededRandom(seed);
    const gradient = ctx.createLinearGradient(100, 0, 770, 660);
    ground.forEach((color, index) => gradient.addColorStop(index * .5, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const marsh = stage.id === 'briarwater';
    const quarry = stage.id === 'emberglass';
    if (marsh) {
      drawPools(ctx, random);
    } else if (quarry) {
      drawRidges(ctx, [[10, 100, 136], [158, 51, 117], [303, 47, 87], [558, 34, 112], [679, 86, 112], [813, 112, 154], [1013, 128, 162], [965, 589, 179], [642, 639, 162], [181, 662, 142]], ['#634437', '#4d3230', '#af7755']);
      drawLine(ctx, [[321, 430], [393, 460], [465, 455], [536, 419], [578, 409], [663, 399]], '#422b2b', 15);
      drawLine(ctx, [[321, 430], [393, 460], [465, 455], [536, 419], [578, 409], [663, 399]], '#b167455e', 3);
    } else {
      drawRidges(ctx, [[-35, 92, 117], [43, 53, 100], [270, 36, 107], [414, 33, 117], [583, 54, 119], [744, 60, 121], [883, 92, 158], [1040, 74, 127], [90, 457, 154], [223, 505, 151], [92, 600, 162], [312, 616, 104]], ['#637582', '#455665', '#bfced0']);
      for (const y of [389, 408, 429, 451]) {
        drawLine(ctx, [[948, y], [1000, y + 14], [1081, y + 11]], '#b3c1bd5c', 2);
      }
    }

    for (let index = 0; index < 6850; index++) {
      ctx.fillStyle = flecks[Math.floor(random() * flecks.length)];
      ctx.fillRect(random() * width, random() * height, 1 + random() * 5, 1 + random() * 2);
    }

    const paths = Object.values(trails).map(({ path }) => path);
    for (let index = 0; index < 435; index++) {
      const x = random() * width;
      const y = random() * height;
      if ((x > 860 && y > 200 && y < 439)
        || stage.points.some(plot => Math.hypot(plot.x - x, plot.y - y) < 37)
        || paths.some(path => path.some(([px, py]) => Math.hypot(px - x, py - y) < 28))) continue;
      const size = 2 + random() * (quarry ? 12 : 8);
      const tint = random();
      if (marsh) {
        ellipse(ctx, x + 2, y, size, size * .45, '#25474185');
        for (const lean of [-.66, 0, .7]) {
          drawLine(ctx, [[x, y + 1], [x + size * lean, y - size * (1.3 - Math.abs(lean))]], tint < .45 ? '#aac17b9d' : '#224c44', 1.4);
        }
      } else {
        ellipse(ctx, x + 2, y + 2, size, size * .44, '#252633a0');
        polygon(ctx, [[x - size, y], [x - size * .45, y - size * .7], [x + size * .27, y - size * .94], [x + size, y]], quarry ? '#5e403b' : '#586976');
        drawLine(ctx, [[x - size * .4, y - size * .7], [x + size * .27, y - size * .94]], quarry ? '#b97a5c' : '#bdcbd1', 1.4);
      }
    }

    [38, 30, 23, 13].forEach((size, index) => {
      paths.forEach(path => drawLine(ctx, path, trail[index], size));
    });
    for (const path of paths) {
      for (let index = 8; index < path.length - 4; index += 2) {
        const [x, y] = path[index];
        ellipse(ctx, x, y + (random() - .5) * 15, 1 + random() * 2, .8, random() > .5 ? '#f5dda665' : '#3e35366e');
      }
    }
    for (const [x, y] of stage.junctions ?? []) {
      ellipse(ctx, x, y, 12, 9, '#513a31');
      ellipse(ctx, x, y, 8, 6, '#c69567');
    }
    finishGround(ctx);
  }

  function drawProceduralGround(ctx, stage, trails) {
    if (stage.id === 'ashglass') {
      drawAshglass(ctx, trails, stage.points);
    } else {
      drawRegionalGround(ctx, stage, trails);
    }
  }

  function drawPaintedRoads(ctx, stage, trails) {
    const { seed, shoulder, rim, tread, dust, grain } = roadStyles[stage.id];
    const random = seededRandom(seed);
    const roads = Object.values(trails);
    const network = new Path2D();
    for (const { path } of roads) {
      network.moveTo(...path[0]);
      for (const [x, y] of path.slice(1)) network.lineTo(x, y);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [size, color] of [[34, shoulder], [28, rim], [21, tread], [11, dust]]) {
      ctx.lineWidth = size;
      ctx.strokeStyle = color;
      ctx.stroke(network);
    }

    // Scatter brush marks across the road using the same arc length and direction as the enemies.
    const occupied = new Set();
    for (const trail of roads) {
      for (let distance = 2; distance < trail.length - 3; distance += 2.2) {
        const [x, y] = position(trail, distance);
        const cell = `${Math.round(x / 3.3)},${Math.round(y / 3.3)}`;
        if (occupied.has(cell)) continue;
        occupied.add(cell);
        const [nextX, nextY] = position(trail, distance + 2);
        const angle = Math.atan2(nextY - y, nextX - x);
        for (let detail = 0; detail < 4; detail++) {
          const lateral = (random() - .5) * 31;
          const brushX = x - Math.sin(angle) * lateral;
          const brushY = y + Math.cos(angle) * lateral;
          const length = .65 + random() * (Math.abs(lateral) > 10 ? 4.1 : 3.1);
          ctx.beginPath();
          ctx.ellipse(brushX, brushY, length, .35 + random() * 1.35, angle + (random() - .5) * 1.8, 0, Math.PI * 2);
          ctx.fillStyle = grain[Math.floor(random() * grain.length)];
          ctx.fill();
        }
      }
    }
  }

  function connectAshglassRiver(ctx) {
    // Borrow the painted rapids upstream to carry the channel through the grassy ford.
    const patch = document.createElement('canvas');
    patch.width = 134;
    patch.height = 72;
    const water = patch.getContext('2d');
    water.drawImage(ctx.canvas, 718, 230, 134, 51, 0, 0, patch.width, patch.height);
    water.globalCompositeOperation = 'destination-in';
    for (const [x, y, start, end] of [[patch.width, 0, .14, .86], [0, patch.height, .13, .90]]) {
      const mask = water.createLinearGradient(0, 0, x, y);
      mask.addColorStop(0, '#0000');
      mask.addColorStop(start, '#000');
      mask.addColorStop(end, '#000');
      mask.addColorStop(1, '#0000');
      water.fillStyle = mask;
      water.fillRect(0, 0, patch.width, patch.height);
    }
    ctx.save();
    ctx.transform(1, 0, -.17, 1, 45, 0);
    ctx.drawImage(patch, 716, 265);
    ctx.restore();
  }

  function drawStoneBridge(ctx, trail) {
    const deck = trail.path.filter(([x]) => x >= 730 && x <= 836);
    const closest = x => deck.reduce((best, point) => Math.abs(point[0] - x) < Math.abs(best[0] - x) ? point : best);
    const offsets = offset => deck.map(([x, y]) => [x, y + offset]);
    const random = seededRandom(31728);
    const slab = (top, bottom, color) => polygon(ctx, [...offsets(top), ...offsets(bottom).reverse()], color);
    slab(-16, 21, '#25332cbe');
    slab(-14, 16, '#595749');
    slab(-11, 11, '#a79b7f');
    for (let x = deck[0][0]; x < deck.at(-1)[0] - 7; x += 4 + random() * 6) {
      const [, y] = closest(x);
      const joint = y + (random() - .5) * 8;
      polygon(ctx, [[x, y - 11], [x + 5, y - 10], [x + 7, joint], [x + 1, joint]], '#c2b99c89');
      polygon(ctx, [[x + 2, joint + 1], [x + 7, joint], [x + 6, y + 11], [x + 1, y + 11]], '#736e638b');
      drawLine(ctx, [[x, y - 11], [x + 1, joint], [x + 2, y + 10]], '#554f4591', .8);
    }
    for (const side of [-1, 1]) {
      slab(side * 14 - 3, side * 14 + 2, '#776d5a');
      for (let x = deck[0][0]; x < deck.at(-1)[0] - 7; x += 7) {
        const [, y] = closest(x);
        const rail = y + side * 14;
        polygon(ctx, [[x, rail - 3], [x + 6, rail - 4], [x + 6, rail], [x, rail + 1]], random() < .6 ? '#b7ad8e' : '#8c866c');
      }
    }
  }

  function drawPaintedKeep(ctx, art, { width: artWidth, gate, shadowBase = .91 }, [gateX, gateY], ambience) {
    const artHeight = artWidth * art.naturalHeight / art.naturalWidth;
    const left = gateX - artWidth * gate[0];
    const top = gateY - artHeight * gate[1];
    const shadowX = left + artWidth * .54;
    const shadowY = top + artHeight * shadowBase;
    const spread = artWidth * .49;
    ctx.save();
    ctx.translate(shadowX, shadowY);
    ctx.scale(1, .4);
    const shadow = ctx.createRadialGradient(0, 0, 8, 0, 0, spread);
    shadow.addColorStop(0, '#202620bd');
    shadow.addColorStop(.66, '#25282075');
    shadow.addColorStop(1, '#25282000');
    ellipse(ctx, 0, 0, spread, spread, shadow);
    ctx.restore();

    const plate = ambience ? sceneryMotion.keepPlate(ambience, art, left, top, artWidth / art.naturalWidth) : art;
    ctx.drawImage(plate, left, top, artWidth, artHeight);
  }

  function makeGroundLayer(stage, trails) {
    const backgroundArt = scenery[stage.id];
    const keep = keepDesigns[stage.id];
    const ground = { fallback: null, illustration: null, ready: null, ambience: null };
    function assemble() {
      if (!backgroundArt.image) return;
      const layer = document.createElement('canvas');
      layer.width = width;
      layer.height = height;
      const groundContext = layer.getContext('2d');
      groundContext.imageSmoothingQuality = 'high';
      groundContext.drawImage(backgroundArt.image, 0, 0, width, height);
      if (stage.id === 'ashglass') connectAshglassRiver(groundContext);
      drawPaintedRoads(groundContext, stage, trails);
      if (stage.id === 'ashglass') drawStoneBridge(groundContext, trails.north);
      ground.ambience = sceneryMotion.prepare(stage, layer);
      const entrance = stage.routes.north.at(-1);
      if (keep.art.image) drawPaintedKeep(groundContext, keep.art.image, keep, entrance, ground.ambience);
      else if (fallbackKeep.image) drawPaintedKeep(groundContext, fallbackKeep.image, { width: 220, gate: [.28, .86] }, entrance);
      else drawKeep(groundContext);
      ground.illustration = layer;
      ground.fallback = null;
    }
    if ([backgroundArt, keep.art, fallbackKeep].some(asset => asset.image === undefined)) {
      ground.ready = Promise.all([backgroundArt.ready, keep.art.ready, fallbackKeep.ready]).then(assemble);
    } else {
      assemble();
    }
    return ground;
  }

  function drawGround(ctx, stage, trails) {
    if (!groundLayers.has(stage.id)) groundLayers.set(stage.id, makeGroundLayer(stage, trails));
    const ground = groundLayers.get(stage.id);
    const request = {};
    currentGround.set(ctx, request);
    if (ground.illustration) {
      ctx.drawImage(ground.illustration, 0, 0);
      return;
    }
    if (!ground.fallback) {
      ground.fallback = document.createElement('canvas');
      ground.fallback.width = width;
      ground.fallback.height = height;
      drawProceduralGround(ground.fallback.getContext('2d'), stage, trails);
    }
    ctx.drawImage(ground.fallback, 0, 0);
    ground.ready?.then(() => {
      if (ground.illustration && currentGround.get(ctx) === request) {
        ctx.drawImage(ground.illustration, 0, 0);
      }
    });
  }

  function drawAmbience(ctx, stage, clock, reducedMotion) {
    const ambience = groundLayers.get(stage.id)?.ambience;
    if (ambience) sceneryMotion.draw(ctx, ambience, clock, reducedMotion);
  }

  function drawKeep(ctx) {
    ellipse(ctx, 954, 363, 100, 44, '#2a372c');
    ellipse(ctx, 955, 355, 93, 45, '#747460');
    ellipse(ctx, 954, 349, 92, 42, '#97917a');
    polygon(ctx, [[880, 350], [897, 311], [956, 295], [1026, 310], [1039, 339], [1002, 372], [934, 388]], '#444941');
    polygon(ctx, [[880, 337], [897, 295], [958, 281], [1026, 295], [1039, 325], [1002, 358], [932, 374]], '#a19d84');
    polygon(ctx, [[880, 337], [932, 357], [1002, 343], [1039, 313], [1039, 328], [1002, 360], [931, 376], [880, 352]], '#777766');
    polygon(ctx, [[887, 327], [896, 318], [913, 324], [913, 346], [894, 348]], '#383b32');
    drawLine(ctx, [[886, 328], [893, 320], [903, 321], [914, 327]], '#d8c8a3', 3);

    function tower(x, y, size, rise) {
      ellipse(ctx, x + 9, y + 1, size * 1.35, size * .48, '#31352f91');
      polygon(ctx, [[x - size, y], [x - size, y - rise], [x + size, y - rise], [x + size, y], [x, y + 9]], '#a09d88');
      polygon(ctx, [[x, y - rise], [x + size, y - rise], [x + size, y], [x, y + 9]], '#727466');
      polygon(ctx, [[x - size - 4, y - rise], [x, y - rise - 34], [x + size + 4, y - rise], [x, y - rise + 7]], '#725349');
      polygon(ctx, [[x, y - rise - 34], [x + size + 4, y - rise], [x, y - rise + 7]], '#493d3c');
      drawLine(ctx, [[x - size - 4, y - rise], [x, y - rise - 34]], '#b78868', 2);
      drawLine(ctx, [[x - size * .52, y - rise + 11], [x - size * .52, y - rise + 19]], '#f0cc7d', 3);
      drawLine(ctx, [[x - size * .72, y - 6], [x - size * .29, y - 4]], '#c1b294', 1);
    }

    tower(968, 310, 23, 57);
    const glow = ctx.createRadialGradient(966, 218, 0, 966, 218, 34);
    glow.addColorStop(0, '#cfffcabf');
    glow.addColorStop(1, '#78f3ad00');
    ellipse(ctx, 966, 218, 34, 34, glow);
    polygon(ctx, [[967, 203], [975, 217], [967, 228], [960, 218]], '#ccffe2');
    polygon(ctx, [[967, 203], [967, 228], [960, 218]], '#f5ffdf');
    tower(1012, 332, 19, 39);
    tower(942, 354, 21, 44);
    tower(1000, 357, 16, 37);
    drawLine(ctx, [[948, 276], [948, 251]], '#d2b783', 2);
    polygon(ctx, [[949, 252], [973, 257], [960, 263], [949, 261]], '#a45447');
    drawLine(ctx, [[949, 253], [971, 257]], '#e5a276', 1);
  }

  function drawTower(canvas, type) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(canvas.width / 50, canvas.height / 48);
    ellipse(ctx, 26, 39, 16, 6, '#0f1b19a6');
    polygon(ctx, [[10, 35], [14, 25], [35, 25], [41, 35], [28, 40]], '#aba489');
    polygon(ctx, [[10, 35], [28, 38], [41, 34], [39, 40], [27, 44], [11, 41]], '#565748');
    if (type === 'ballista') {
      polygon(ctx, [[18, 32], [20, 20], [30, 19], [35, 33], [27, 36]], '#805838');
      drawLine(ctx, [[16, 13], [19, 19], [26, 23], [35, 22], [42, 17]], '#e1b979', 3);
      drawLine(ctx, [[16, 13], [29, 16], [42, 17]], '#f6d49d', 1);
      drawLine(ctx, [[22, 29], [33, 10]], '#aa774a', 4);
      drawLine(ctx, [[23, 27], [35, 6]], '#ede5c4', 1.5);
      polygon(ctx, [[30, 9], [37, 4], [36, 12]], '#e8dfbf');
    } else if (type === 'frost') {
      polygon(ctx, [[16, 34], [17, 16], [25, 13], [33, 16], [35, 34], [25, 38]], '#467c87');
      polygon(ctx, [[16, 34], [17, 16], [25, 13], [25, 37]], '#78bbc4');
      polygon(ctx, [[15, 16], [25, 3], [34, 11], [30, 25], [23, 28]], '#91e1ed');
      polygon(ctx, [[25, 3], [26, 18], [15, 16]], '#d9f9f6');
      polygon(ctx, [[34, 11], [26, 18], [23, 28], [30, 25]], '#5ea6c4');
    } else {
      polygon(ctx, [[16, 34], [18, 20], [24, 14], [32, 18], [35, 34], [25, 38]], '#6d579f');
      drawLine(ctx, [[19, 27], [30, 24], [19, 22], [30, 19]], '#d9a75b', 2.5);
      polygon(ctx, [[23, 7], [30, 5], [27, 12], [33, 12], [22, 23], [25, 15], [20, 15]], '#dfc7ff');
    }
    ctx.restore();
  }

  return { width, height, makeTrails, position, drawGround, drawAmbience, drawTower, drawLine, ellipse, polygon, drawSupport: battleSupportArt.draw };
})();
