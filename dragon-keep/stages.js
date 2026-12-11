'use strict';

const emberglassKeepApproach = [[838, 378], [870, 372], [905, 354], [930, 337]];

const stages = [
  {
    id: 'ashglass',
    name: 'Ashglass Pass',
    description: 'Two roads from the west converge at Dragon Keep in the east.',
    opening: 'Select a + plot on each road to build a tower before wave 1.',
    routes: {
      north: [[-35, 233], [88, 233], [168, 213], [256, 151], [367, 138], [474, 170], [565, 235], [637, 296], [730, 331], [822, 331], [930, 337]],
      south: [[-35, 440], [102, 440], [199, 478], [303, 549], [424, 555], [516, 508], [610, 420], [677, 368], [730, 331], [822, 331], [930, 337]]
    },
    points: [
      { x: 229, y: 226, road: 'north' },
      { x: 443, y: 239, road: 'north' },
      { x: 633, y: 218, road: 'north' },
      { x: 186, y: 389, road: 'south' },
      { x: 413, y: 478, road: 'south' },
      { x: 623, y: 491, road: 'south' }
    ],
    waves: [
      {
        name: 'Skitter scouts',
        forecast: 'Fast skitters attack the north. Three brambleguards follow on the south.',
        groups: [[0, 'north', 'skitter', 6, .86], [3.2, 'south', 'brambleguard', 3, 1.4]]
      },
      {
        name: 'Southern rush',
        forecast: 'A skitter pack rushes south while brambleguards push through the north.',
        groups: [[0, 'north', 'brambleguard', 5, 1.25], [2.7, 'south', 'skitter', 9, .63]]
      },
      {
        name: 'The first cragbacks',
        forecast: 'Cragbacks advance north. A south Wardbearer shrugs off bolts. Use Frost or Lightning against its gold shield.',
        groups: [[0, 'north', 'cragback', 3, 2.4], [1.7, 'north', 'skitter', 5, .84], [0, 'south', 'skitter', 6, .73], [4.5, 'south', 'brambleguard', 3, 1], [7.5, 'south', 'wardbearer', 1, 0]]
      },
      {
        name: 'Two-front assault',
        forecast: 'The north opens hard. Watch for cragbacks behind the southern rush.',
        groups: [[0, 'north', 'brambleguard', 7, .77], [5.1, 'north', 'skitter', 7, .52], [1.7, 'south', 'skitter', 8, .61], [5, 'south', 'cragback', 5, 1.5]]
      },
      {
        name: 'Ashglass siege',
        forecast: 'Mixed packs close in from both roads. Follow the tightest group with magic.',
        groups: [[0, 'north', 'cragback', 5, 1.3], [2.1, 'north', 'brambleguard', 7, .66], [5, 'north', 'skitter', 8, .43], [0, 'south', 'skitter', 10, .57], [4.2, 'south', 'cragback', 5, 1.44], [6.2, 'south', 'brambleguard', 6, .68]]
      }
    ]
  },
  {
    id: 'briarwater',
    name: 'Briarwater Basin',
    description: 'The north road winds around marsh pools. The shorter south road comes up from the southwest bank.',
    opening: 'The north bend keeps passing packs in range longer. Cover the short south bank before the rush.',
    labels: { north: [4, 2], south: [4, 62] },
    routes: {
      north: [[-35, 118], [112, 118], [234, 144], [321, 243], [440, 262], [521, 168], [642, 143], [729, 219], [798, 308], [930, 337]],
      south: [[150, 695], [225, 582], [359, 518], [519, 497], [663, 462], [791, 379], [930, 337]]
    },
    points: [
      { x: 207, y: 213, road: 'north' },
      { x: 427, y: 155, road: 'north', name: 'North bend' },
      { x: 691, y: 267, road: 'north' },
      { x: 331, y: 575, road: 'south' },
      { x: 523, y: 424, road: 'south' },
      { x: 706, y: 484, road: 'south' }
    ],
    waves: [
      {
        name: 'Reedbank rush',
        forecast: 'South-bank skitters have the shortest route. Brambleguards wind around the north pool.',
        groups: [[0, 'south', 'skitter', 7, .8], [1.8, 'north', 'brambleguard', 3, 1.28]]
      },
      {
        name: 'Broken current',
        forecast: 'Small blue Rushlings follow the north Skitters in a tight pack. Lightning can jump between them at the bend.',
        groups: [[0, 'north', 'skitter', 5, .52], [1.8, 'south', 'brambleguard', 6, .92], [5.3, 'north', 'rushling', 6, .21]]
      },
      {
        name: 'Mud and stone',
        forecast: 'The first cragbacks come up the short south bank with skitters close behind.',
        groups: [[0, 'south', 'cragback', 3, 1.84], [1.5, 'north', 'brambleguard', 7, .83], [3.6, 'south', 'skitter', 7, .54]]
      },
      {
        name: 'Flood line',
        forecast: 'Skitters spread across both roads before a heavy north column reaches the bend.',
        groups: [[0, 'south', 'skitter', 10, .54], [0, 'north', 'skitter', 8, .56], [3.4, 'north', 'cragback', 5, 1.32], [5.2, 'south', 'brambleguard', 6, .75]]
      },
      {
        name: 'Siege of the basin',
        forecast: 'South cragbacks lead. Wardbearers join the north column and a pack of Rushlings follows.',
        groups: [[0, 'south', 'cragback', 6, 1.21], [1.4, 'north', 'brambleguard', 7, .62], [4.6, 'north', 'wardbearer', 2, 1.24], [4.1, 'south', 'skitter', 10, .48], [5, 'north', 'cragback', 5, 1.18], [7.2, 'north', 'rushling', 8, .21]]
      }
    ]
  },
  {
    id: 'emberglass',
    name: 'Emberglass Crossing',
    description: 'The north road splits into the ridge and hollow, which rejoin before the keep. A separate approach runs along the south edge.',
    opening: 'The north junction covers both branches early. Lightning can jump between packs as they split.',
    labels: { north: [2, 4], south: [3, 87] },
    junctions: [[230, 256], [765, 297]],
    routes: {
      north: [[-35, 263], [98, 263], [230, 256], [325, 165], [437, 124], [578, 160], [675, 235], [765, 297], [780, 339], [800, 372], ...emberglassKeepApproach],
      hollow: [[-35, 263], [98, 263], [230, 256], [331, 334], [446, 380], [568, 351], [669, 312], [765, 297], [780, 339], [800, 372], ...emberglassKeepApproach],
      south: [[-35, 559], [130, 569], [310, 572], [450, 536], [597, 517], [727, 469], [813, 391], ...emberglassKeepApproach]
    },
    routeRoads: { hollow: 'north' },
    points: [
      { x: 198, y: 178, road: 'north', name: 'North junction' },
      { x: 445, y: 77, road: 'north', name: 'North ridge' },
      { x: 424, y: 343, road: 'north', name: 'North hollow' },
      { x: 734, y: 190, road: 'north', name: 'North rejoin' },
      { x: 163, y: 500, road: 'south' },
      { x: 450, y: 589, road: 'south' },
      { x: 689, y: 420, road: 'south' }
    ],
    waves: [
      {
        name: 'Fork scouts',
        forecast: 'Skitters take both northern branches. A small brambleguard patrol comes south.',
        groups: [[0, 'north', 'skitter', 4, .62], [.65, 'hollow', 'skitter', 4, .62], [2.4, 'south', 'brambleguard', 3, 1.3]]
      },
      {
        name: 'Hollow charge',
        forecast: 'Brambleguards mass in the hollow. A tight Rushling pack takes the ridge while Skitters attack south.',
        groups: [[0, 'hollow', 'brambleguard', 6, .92], [1.8, 'north', 'rushling', 6, .22], [3.1, 'south', 'skitter', 8, .65]]
      },
      {
        name: 'Ridge breakers',
        forecast: 'Cragbacks commit to the ridge while brambleguards cross on the south road.',
        groups: [[0, 'north', 'cragback', 4, 1.68], [1.9, 'south', 'brambleguard', 7, .8], [3.8, 'hollow', 'skitter', 8, .5]]
      },
      {
        name: 'Crossing assault',
        forecast: 'Rushlings split for the ridge and hollow together. Chain Lightning at the north junction. Cragbacks drive in from the south.',
        groups: [[0, 'hollow', 'brambleguard', 5, .83], [1.4, 'south', 'cragback', 5, 1.3], [2.8, 'north', 'rushling', 6, .24], [2.92, 'hollow', 'rushling', 6, .24], [5.2, 'south', 'skitter', 8, .5]]
      },
      {
        name: 'Siege at the crossing',
        forecast: 'Cragbacks advance through the hollow and south road. Wardbearers and Rushlings take the ridge.',
        groups: [[0, 'hollow', 'cragback', 7, 1.17], [0, 'south', 'skitter', 8, .55], [2.8, 'north', 'brambleguard', 5, .58], [4.2, 'south', 'cragback', 6, 1.2], [4.6, 'north', 'wardbearer', 3, .83], [5.8, 'north', 'rushling', 8, .24], [7.1, 'hollow', 'skitter', 7, .55]]
      }
    ]
  },
  {
    id: 'stormwatch',
    name: 'Stormwatch Steps',
    description: 'The north road descends from the high pass. The shorter south road climbs steep switchbacks to the keep.',
    opening: 'The south switchback gives towers extra time to fire. Watch for waves arriving together at the keep.',
    labels: { north: [30, 4], south: [16, 87] },
    routes: {
      north: [[112, -35], [128, 90], [223, 154], [376, 145], [490, 112], [621, 150], [697, 239], [783, 303], [858, 320], [930, 337]],
      south: [[438, 695], [477, 596], [546, 546], [648, 552], [775, 542], [818, 474], [806, 401], [858, 348], [930, 337]]
    },
    points: [
      { x: 216, y: 77, road: 'north' },
      { x: 356, y: 225, road: 'north' },
      { x: 619, y: 237, road: 'north' },
      { x: 471, y: 500, road: 'south' },
      { x: 676, y: 473, road: 'south', name: 'South switchback' },
      { x: 912, y: 484, road: 'south' }
    ],
    waves: [
      {
        name: 'Steps patrol',
        forecast: 'Brambleguards climb the south steps. North skitters can catch them at the keep.',
        groups: [[0, 'south', 'brambleguard', 5, 1.12], [.6, 'north', 'skitter', 6, .72]]
      },
      {
        name: 'The waiting pack',
        forecast: 'Gold-shielded Wardbearers join the north column. Delayed south Skitters can still arrive first.',
        groups: [[0, 'north', 'brambleguard', 5, .85], [1.65, 'north', 'wardbearer', 2, 1.3], [2.6, 'south', 'skitter', 10, .56]]
      },
      {
        name: 'Icefall',
        forecast: 'North cragbacks cross the heights while two tight Rushling packs climb the south steps.',
        groups: [[0, 'north', 'cragback', 4, 1.67], [3, 'south', 'rushling', 8, .23], [6.4, 'south', 'rushling', 8, .23], [5.3, 'north', 'brambleguard', 5, .82]]
      },
      {
        name: 'Storm front',
        forecast: 'South heavy units have a shorter climb. Shift magic as the north packs arrive.',
        groups: [[0, 'north', 'brambleguard', 8, .69], [2, 'south', 'cragback', 5, 1.26], [4.4, 'north', 'skitter', 9, .49], [5.8, 'south', 'brambleguard', 7, .64]]
      },
      {
        name: 'The high siege',
        forecast: 'North Wardbearers arrive behind Cragbacks. South Rushlings sprint toward the keep before the heavies.',
        groups: [[0, 'north', 'cragback', 7, 1.12], [1.8, 'south', 'rushling', 12, .23], [3.9, 'north', 'brambleguard', 7, .62], [5.6, 'south', 'cragback', 7, 1.07], [6.5, 'north', 'wardbearer', 3, .9], [7.4, 'north', 'skitter', 8, .45], [8.3, 'south', 'brambleguard', 6, .61]]
      }
    ]
  }
];
