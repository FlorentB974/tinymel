import { airlinePaint, paintTailBadge } from './aircraft-liveries.js';
import { fuselageColor, fuselageTexture, paintFuselageFace } from './aircraft-textures.js';
import { buildHelicopter, HELICOPTER_AIRFRAMES, helicopterType } from './helicopter-art.js';

// Each wing section is [semi-span fraction, leading edge, trailing edge, height].
// Chord positions are fractions of fuselage length, and heights of body width.
const A380 = {
  doubleDeck: true, fuselageHeight: 8.45, tailHeight: 24.09, cockpit: 'a380',
  wing: [[0, -.22, .215, 0], [.34, -.083, .18, .06], [.56, .023, .15, .10],
    [.82, .14, .196, .175], [1, .224, .25, .238]],
  wingtip: 'fence', engine: { radius: 1.81, length: 7.35, span: .193, ground: 1.07,
    outer: { radius: 1.79, span: .333 } },
};
const A350 = {
  fuselageHeight: 6.13, tailHeight: 17.05, cockpit: 'mask',
  wing: [[0, -.176, .178, 0], [.32, -.059, .134, .075], [.58, .064, .192, .155],
    [.82, .163, .216, .19], [.93, .20, .236, .25], [.975, .215, .244, .40], [1, .23, .255, .91]],
  wingtip: 'blend', engine: { radius: 1.83, length: 7.30, span: .172, ground: .95 },
};
const B787 = {
  fuselageHeight: 5.93, tailHeight: 17.02, cockpit: 'dreamliner',
  wing: [[0, -.183, .183, 0], [.33, -.055, .133, .09], [.57, .053, .179, .19],
    [.80, .16, .231, .345], [.93, .242, .284, .58], [1, .316, .333, .83]],
  wingtip: 'rake', engine: { radius: 1.77, length: 6.8, span: .170, ground: .95, chevrons: true },
};
const B737_CLASSIC = {
  fuselageHeight: 4.02, tailHeight: 11.13, cockpit: '737',
  wing: [[0, -.164, .165, 0], [.38, -.071, .119, .07], [.69, .004, .118, .14], [1, .099, .136, .225]],
  engine: { radius: 1.05, length: 3.76, span: .147, ground: .48, flatBottom: .76 },
};
const B737_NG = {
  ...B737_CLASSIC, tailHeight: 12.55,
  wing: [[0, -.161, .16, 0], [.36, -.070, .122, .075], [.68, .026, .125, .155], [1, .132, .184, .28]],
  wingtip: 'blended737', engine: { radius: 1.08, length: 4.03, span: .149, ground: .48, flatBottom: .83 },
};
const B737_MAX = {
  ...B737_NG, wingtip: 'split',
  engine: { radius: 1.21, length: 4.42, span: .152, ground: .45, flatBottom: .90, chevrons: true },
};

// Original illustrations based on the proportions of common YMML aircraft.
// Dimensions are representative for each ICAO type family.
const AIRFRAMES = {
  A20N: [38, 36, 4, 'jet'], A21N: [45, 36, 4, 'jet'],
  A306: [54, 45, 5.6, 'wide'], A30B: [54, 45, 5.6, 'wide'],
  A319: [34, 34, 4, 'jet'], A320: [38, 35, 4, 'jet'], A321: [45, 36, 4, 'jet'],
  A332: [59, 60, 5.6, 'wide'], A333: [64, 60, 5.6, 'wide'],
  A339: [64, 64, 5.6, 'wide'], A343: [64, 60, 5.6, 'quad'], A346: [75, 63, 5.6, 'quad'],
  A359: [66.61, 64.75, 5.96, 'wide', A350], A35K: [73.79, 64.75, 5.96, 'wide', A350],
  A388: [72.73, 79.75, 7.14, 'quad', A380],
  BCS1: [35, 35, 3.7, 'jet'], BCS3: [39, 35, 3.7, 'jet'],
  B712: [38, 28, 3.3, 'rearJet'],
  B733: [33.40, 28.88, 3.76, 'jet', B737_CLASSIC], B734: [36, 28.88, 3.76, 'jet', B737_CLASSIC],
  B735: [31.01, 28.88, 3.76, 'jet', B737_CLASSIC], B736: [31.24, 34.32, 3.76, 'jet', { ...B737_NG, wingtip: null }],
  B737: [33.63, 35.79, 3.76, 'jet', B737_NG], B738: [39.47, 35.79, 3.76, 'jet', B737_NG],
  B739: [42.11, 35.79, 3.76, 'jet', B737_NG],
  B37M: [35.56, 35.92, 3.76, 'jet', B737_MAX], B38M: [39.52, 35.92, 3.76, 'jet', B737_MAX],
  B39M: [42.16, 35.92, 3.76, 'jet', B737_MAX], B3XM: [43.79, 35.92, 3.76, 'jet', B737_MAX],
  B744: [71, 64, 6.5, 'quad'], B748: [76, 68, 6.5, 'quad'],
  B752: [47, 38, 3.8, 'jet'], B753: [54, 38, 3.8, 'jet'],
  B762: [49, 48, 5, 'wide'], B763: [55, 48, 5, 'wide'],
  B772: [64, 61, 6.2, 'wide'], B773: [74, 61, 6.2, 'wide'],
  B77L: [64, 65, 6.2, 'wide'], B77W: [74, 65, 6.2, 'wide'],
  B788: [56.72, 60.12, 5.77, 'wide', B787], B789: [62.81, 60.12, 5.77, 'wide', B787],
  B78X: [68.28, 60.12, 5.77, 'wide', B787],
  E170: [30, 26, 3.0, 'jet'], E175: [32, 26, 3.0, 'jet'],
  E190: [36, 29, 3.1, 'jet'], E195: [39, 29, 3.1, 'jet'], E295: [41, 35, 3.1, 'jet'],
  F100: [36, 28, 3.3, 'rearJet'], F70: [31, 28, 3.3, 'rearJet'],
  CL60: [21, 20, 2.5, 'rearJet'], GLF5: [29, 28, 2.4, 'rearJet'],
  GLF6: [30, 30, 2.5, 'rearJet'], GLEX: [30, 29, 2.5, 'rearJet'],
  C56X: [16, 17, 1.8, 'rearJet'], PC24: [17, 17, 1.8, 'rearJet'],
  DH8A: [22, 26, 2.7, 'prop'], DH8B: [22, 26, 2.7, 'prop'],
  DH8C: [26, 27, 2.7, 'prop'], DH8D: [33, 28, 2.7, 'prop'],
  AT72: [27, 27, 2.8, 'prop'], AT76: [27, 27, 2.8, 'prop'],
  SF34: [20, 21, 2.2, 'prop'], SW4: [18, 17, 1.9, 'prop'],
  B190: [18, 18, 1.7, 'prop'], B350: [14, 18, 1.6, 'prop'], BE20: [13, 17, 1.5, 'prop'],
  C208: [13, 16, 1.7, 'light'], PC12: [14, 16, 1.6, 'light'],
  C172: [8, 11, 1.2, 'light'], SR22: [8, 12, 1.2, 'light'],
  PA28: [7, 11, 1.2, 'light'], DA40: [8, 12, 1.2, 'light'],
  ...HELICOPTER_AIRFRAMES,
};
const GENERIC = {
  A1: [9, 11, 1.3, 'light'],
  A2: [23, 23, 2.5, 'prop'],
  A3: [39, 35, 3.8, 'jet'],
  A4: AIRFRAMES.B773,
  A5: AIRFRAMES.B789,
  A6: AIRFRAMES.A388,
  A7: [13, 13, 2.5, 'heli'],
  B2: [8, 13, 1.1, 'light'],
  C1: [6, 3, 2.2, 'vehicle'],
  C2: [6, 3, 2.2, 'vehicle'],
};

const models = new WeakMap();
const relief = .64;
const shadowOffset = [.22, .20];
const maxClimb = 8;
const climbSine = Math.sin(maxClimb * Math.PI / 180);
const lighting = {
  day: { shade: 1, tint: [1, 1, 1], shadow: '#273a372b', outline: '#3444496e', backing: '#d6ddda' },
  dusk: { shade: .84, tint: [1.04, .98, .92], shadow: '#242e343a', outline: '#26343e80', backing: '#aeb5b8' },
  night: { shade: .62, tint: [.91, .97, 1.06], shadow: '#15203145', outline: '#101e2b8a', backing: '#687587' },
};
const titanium = '#9eacb0';
const alloy = '#d1d8d9';
const rubber = '#303c42';
const glass = '#294553';

export function aircraftArtwork(aircraft) {
  const reported = helicopterType(String(aircraft.type ?? '').trim().toUpperCase(), aircraft.desc);
  const category = String(aircraft.category ?? '').trim().toUpperCase();
  const paint = airlinePaint(aircraft);
  const type = AIRFRAMES[reported] || reported === 'GND' ? reported : paint.airframe ?? reported;
  const model = type === 'GND' ? GENERIC.C2 : type === 'HELI' ? GENERIC.A7 : (AIRFRAMES[type] ?? GENERIC[category] ?? GENERIC.A3);
  if (!models.has(model)) models.set(model, new Map());
  const variations = models.get(model);
  if (!variations.has(paint)) variations.set(paint, buildModel(model, paint, type));
  return variations.get(paint);
}

function normalFor(points) {
  const n = [0, 0, 0];
  for (let i = 0; i < points.length; i++) {
    const [x, y, z] = points[i];
    const [a, b, c] = points[(i + 1) % points.length];
    n[0] += y * c - z * b;
    n[1] += z * a - x * c;
    n[2] += x * b - y * a;
  }
  const length = Math.hypot(...n) || 1;
  return n.map((coordinate) => coordinate / length);
}

function rgb(hex) {
  return [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
}

function lampRadius(kind, metres) {
  return (kind === 'landing' ? 3.2 : 1.7) * Math.max(.15, Math.min(1.4, metres / 42));
}

function spriteCanvasMetres(metres, faces, lights) {
  // Leave room for the silhouette and its shadow at any heading and climb angle.
  const shadowLength = Math.hypot(...shadowOffset);
  let radius = 0;
  function bound([x, y, z]) {
    const horizontal = Math.hypot(x, Math.abs(y) + Math.abs(z) * climbSine);
    const vertical = Math.abs(z) + Math.abs(y) * climbSine;
    return Math.max(Math.hypot(horizontal, vertical * relief), horizontal + vertical * shadowLength);
  }
  for (const { points } of faces) {
    for (const position of points) radius = Math.max(radius, bound(position));
  }
  for (const { kind, pos } of lights) {
    radius = Math.max(radius, bound(pos) + lampRadius(kind, metres));
  }
  return Math.max(metres, radius * 2.04);
}

function buildModel([length, span, width, family, shape], paint, type) {
  const faces = [];
  const decals = [];
  const lights = [];
  const radius = width / 2;
  const base = radius + Math.max(width * .39, .7);
  const prop = family === 'prop' || family === 'light';
  const tail = length / 2;
  const nose = -tail;

  function face(points, color) {
    const panel = { points, normal: normalFor(points), color: rgb(color) };
    faces.push(panel);
    return panel;
  }

  function slab(top, depth, color, edge = color) {
    if (normalFor(top)[2] < 0) top = [...top].reverse();
    const bottom = top.map(([x, y, z]) => [x, y, z - depth]);
    const skin = face(top, color);
    face([...bottom].reverse(), edge);
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length;
      face([top[i], bottom[i], bottom[j], top[j]], edge);
    }
    return skin;
  }

  function gearSlab(top, depth) {
    const start = faces.length;
    slab(top, depth, rubber);
    for (let i = start; i < faces.length; i++) faces[i].gear = true;
  }

  function bogie(x, y, axleCount, wheelRadius, strutHeight) {
    const first = faces.length;
    const track = wheelRadius * .82;
    const spacing = wheelRadius * 2.24;
    const beamHalf = Math.max(.18, (axleCount - 1) * spacing / 2);
    const strutHalf = wheelRadius * .31;
    slab([[x - strutHalf, y - strutHalf, strutHeight], [x + strutHalf, y - strutHalf, strutHeight],
      [x + strutHalf, y + strutHalf, strutHeight], [x - strutHalf, y + strutHalf, strutHeight]],
    strutHeight - wheelRadius, '#9caaae');
    slab([[x - track, y - beamHalf, wheelRadius * 1.19], [x + track, y - beamHalf, wheelRadius * 1.19],
      [x + track, y + beamHalf, wheelRadius * 1.19], [x - track, y + beamHalf, wheelRadius * 1.19]],
    wheelRadius * .32, '#758185');
    for (let axle = 0; axle < axleCount; axle++) {
      const wheelY = y + (axle - (axleCount - 1) / 2) * spacing;
      for (const wheelSide of [-1, 1]) {
        const wheelX = x + wheelSide * track;
        const ring = (across, scale) => Array.from({ length: 8 }, (_, index) => {
          const angle = index * Math.PI / 4;
          return [across, wheelY + Math.cos(angle) * wheelRadius * scale, wheelRadius * (1 + Math.sin(angle) * scale)];
        });
        const left = ring(wheelX - wheelRadius * .34, 1);
        const right = ring(wheelX + wheelRadius * .34, 1);
        for (let i = 0; i < left.length; i++) {
          const j = (i + 1) % left.length;
          face([left[i], left[j], right[j], right[i]], rubber);
        }
        face([...left].reverse(), '#444e50');
        face(right, '#444e50');
        face([...ring(left[0][0] - .012, .39)].reverse(), titanium);
        face(ring(right[0][0] + .012, .39), titanium);
      }
    }
    for (let i = first; i < faces.length; i++) {
      faces[i].gear = true;
      faces[i].detailOnly = true;
    }
  }

  function tube(x, rings, segments, material, { endSerration = 0, flatBottom = 1, startAngle = 0 } = {}) {
    const rows = rings.map(([y, center, rx, rz], row) => Array.from({ length: segments }, (_, i) => {
      const a = startAngle + 2 * Math.PI * i / segments;
      const serration = row === rings.length - 1 && i % 2 ? endSerration : 0;
      const z = Math.sin(a);
      return [x + rx * Math.cos(a), y + serration, center + rz * (z < 0 ? z * flatBottom : z)];
    }));
    for (let row = 1; row < rows.length; row++) {
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        const points = [rows[row - 1][i], rows[row][i], rows[row][next], rows[row - 1][next]];
        face(points, material(row, startAngle + (2 * Math.PI * (i + .5)) / segments));
      }
    }
    return rows;
  }

  function decal(origin, u, v, normal, draw) {
    decals.push({ origin, u, v, normal, draw });
  }

  const metres = Math.max(length, span) * 1.15;
  function sprite(skin) {
    return { faces, decals, lights, metres, canvasMetres: spriteCanvasMetres(metres, faces, lights), family, skin };
  }
  if (family === 'heli') {
    buildHelicopter(type, length, span, width, paint, { face, slab, tube, gearSlab, decal, lights });
    return sprite();
  }

  if (family === 'vehicle') {
    slab([[-radius, nose, 2.1], [radius, nose, 2.1], [radius, tail, 2.1], [-radius, tail, 2.1]], 1.7, '#e9deae', '#b2a66f');
    slab([[-radius * .88, nose + 1, 2.17], [radius * .88, nose + 1, 2.17],
      [radius * .88, nose + .38, 2.17], [-radius * .88, nose + .38, 2.17]], .1, glass);
    slab([[-.18, -.25, 2.38], [.18, -.25, 2.38], [.18, .16, 2.38], [-.18, .16, 2.38]], .21, '#ed9c26');
    lights.push({ pos: [0, -.05, 2.45], color: '#ffb84d', kind: 'nav' });
    lights.push({ pos: [0, nose, 1.5], color: '#fff4cc', kind: 'landing' });
    return sprite();
  }

  const bodyStations = [-.5, -.488, -.471, -.445, -.418, -.371, -.30, .24, .28, .336, .40, .46, .50];
  const doubleDeck = shape?.doubleDeck ?? (family === 'quad' && span > length);
  const profile = shape?.doubleDeck
    ? [.035, .44, .72, .91, .975, .995, 1, 1, .99, .94, .75, .38, .06]
    : shape?.cockpit === 'dreamliner'
      ? [.018, .34, .54, .73, .87, .97, 1, 1, .99, .88, .66, .32, .04]
      : shape?.cockpit === 'mask'
        ? [.018, .26, .49, .73, .88, .98, 1, 1, .99, .90, .68, .35, .04]
        : [.018, .32, .57, .78, .91, .98, 1, 1, .99, .9, .68, .34, .045];
  const upright = shape ? shape.fuselageHeight / 2 : radius * (doubleDeck ? 1.16 : 1);
  const noseTaper = shape?.cockpit === '737' ? .31 : doubleDeck ? .20 : .25;
  const controlRings = bodyStations.map((station, i) => [
    station * length, base + Math.max(0, station - .27) * radius * 2.1
      - (shape && station < 0 ? (1 - profile[i]) * radius * noseTaper : 0),
    radius * profile[i], upright * profile[i],
  ]);
  const bodyRings = [controlRings[0]];
  for (let i = 1; i < controlRings.length; i++) {
    const previous = controlRings[i - 1], next = controlRings[i];
    const steps = Math.ceil((next[0] - previous[0]) / (length * .09));
    for (let step = 1; step <= steps; step++) {
      bodyRings.push(previous.map((value, j) => value + (next[j] - value) * step / steps));
    }
  }
  const segments = 20;
  tube(0, bodyRings, segments, () => paint.body, { startAngle: -Math.PI / 2 });
  for (let row = 1; row < bodyRings.length; row++) {
    const u0 = bodyRings[row - 1][0] / length + .5;
    const u1 = bodyRings[row][0] / length + .5;
    for (let column = 0; column < segments; column++) {
      faces[(row - 1) * segments + column].uv = [u0, u1, column / segments, (column + 1) / segments];
    }
  }

  for (const side of [-1, 1]) {
    const sections = shape?.wing;
    const outer = sections?.at(-1);
    const wingRoot = length * (sections?.[0][1] ?? (prop ? -.16 : -.15));
    const tip = side * span / 2;
    const sweep = prop ? .072 : family === 'wide' ? .275 : family === 'quad' ? .24 : .216;
    const wingTip = outer ? outer[1] * length : wingRoot + length * sweep;
    const height = prop ? base + radius * .75 : base - radius * .43;
    const inner = side * radius * .62;

    const wingPoint = ([fraction, front, back, rise], trailing) =>
      [inner + (tip - inner) * fraction, (trailing ? back : front) * length, height + width * rise];
    const planform = sections ? [
      ...sections.map((section) => wingPoint(section, false)),
      ...sections.map((section) => wingPoint(section, true)).reverse(),
    ] : [
      [inner, wingRoot, height], [tip * .44, wingRoot + length * .075, height + .29],
      [tip * .955, wingTip, height + width * .35], [tip, wingTip + length * .024, height + width * .36],
      [tip * .66, length * (prop ? .023 : .132), height + width * .23],
      [tip * .38, length * (prop ? .046 : .16), height + .28], [inner, length * .19, height],
    ];
    const wingSkin = slab(planform, width * .125, alloy, '#9caab0');
    wingSkin.ink = { origin: [inner, wingRoot, height], u: [tip - inner, 0, width * .35],
      v: [0, length * .34, 0], draw(ctx, detail) {
        if (!detail) return;
        ctx.lineWidth = .006;
        ctx.strokeStyle = '#566b7445';
        for (const [start, end] of [[.11, .35], [.35, .61], [.61, .85]]) {
          ctx.beginPath();
          ctx.moveTo(start, .87 - start * .31);
          ctx.lineTo(end, .87 - end * .31);
          ctx.lineTo(end + .028, .77 - end * .26);
          ctx.lineTo(start + .022, .76 - start * .26);
          ctx.closePath();
          ctx.stroke();
        }
        ctx.strokeStyle = '#f9fbec90';
        ctx.beginPath();
        ctx.moveTo(.06, .074);
        ctx.quadraticCurveTo(.45, .16, .94, sweep / .34 + .019);
        ctx.stroke();
      } };
    if (!sections) {
      slab([[tip * .42, length * .137, height + .36], [tip * .86, wingTip + length * .038, height + width * .32],
        [tip * .86, wingTip + length * .027, height + width * .33], [tip * .38, length * .106, height + .37]], .05, '#a0aeb2');
      const fin = prop ? .43 : family === 'wide' ? .60 : .92;
      const winglet = [[tip * .965, wingTip - .55, height + width * .35],
        [tip * 1.015, wingTip + .14, height + width * fin],
        [tip * 1.024, wingTip + 1.02, height + width * (fin - .05)], [tip * .995, wingTip + length * .026, height + width * .35]];
      face(winglet, paint.tip ?? '#637b87');
      face([...winglet].reverse(), paint.tip ?? '#637b87');
    } else if (shape.wingtip && shape.wingtip !== 'rake' && shape.wingtip !== 'blend') {
      const front = wingPoint(outer, false);
      const back = wingPoint(outer, true);
      const chord = back[1] - front[1];
      const fence = shape.wingtip === 'fence';
      const wingletTop = fence ? 1.11 : shape.wingtip === 'split' ? 1.95 : 2.47;
      const winglet = [front, [tip + side * .19, front[1] + chord * .27, front[2] + wingletTop],
        [tip + side * .23, back[1] + chord * .15, front[2] + wingletTop * .92], back];
      const wingletColor = paint.tip ?? alloy;
      face(winglet, wingletColor);
      face([...winglet].reverse(), wingletColor);
      if (fence || shape.wingtip === 'split') {
        const depth = fence ? .45 : 1.13;
        const lower = [front, back,
          [tip + side * .22, back[1] + chord * .12, back[2] - depth],
          [tip + side * .20, front[1] + chord * .47, front[2] - depth]];
        face(lower, wingletColor);
        face([...lower].reverse(), wingletColor);
      }
    } else if ((shape.wingtip === 'blend' || shape.wingtip === 'rake') && paint.tip) {
      const [fraction, front, back, rise] = outer;
      const inset = [fraction - .012, front - .009, back - .007, rise - .047];
      const cap = [wingPoint(inset, false), wingPoint(outer, false), wingPoint(outer, true), wingPoint(inset, true)]
        .map(([x, y, z]) => [x, y, z + .02]);
      slab(cap, .12, paint.tip);
    }
    const lamp = side < 0 ? '#f88473' : '#79eeb5';
    const lx = tip * (outer ? .992 : .963);
    const ly = outer ? wingTip + (outer[2] - outer[1]) * length * .31 : wingTip + length * .013;
    const lz = height + width * (outer ? outer[3] : .39) + .08;
    slab([[lx - .26, ly - .2, lz], [lx + .26, ly - .2, lz], [lx + .26, ly + .2, lz], [lx - .26, ly + .2, lz]], .09, lamp);
    lights.push({ pos: [lx, ly, lz], color: side < 0 ? '#ff6f61' : '#57f2a6', kind: 'nav' });

    const tTail = prop || family === 'rearJet';
    const hz = tTail ? base + radius * 2.06 : base + radius * .22;
    slab([[inner, tail - length * .205, hz], [tip * .38, tail - length * .117, hz + radius * .15],
      [tip * .40, tail - length * .064, hz + radius * .20], [inner, tail - length * .057, hz]],
    radius * .12, alloy, '#87999e');

    function motor(across, start, rad, center, config, mount) {
      const end = start + (config?.length ?? length * (prop ? .19 : .139));
      const engineX = side * across;
      if (mount) {
        const upperFront = mount.front + rad * .13;
        const upperBack = Math.min(mount.back - rad * .25, upperFront + rad * 2.4);
        const lowerHeight = center + rad * .82;
        const upper = [[engineX - rad * .23, upperFront, mount.z], [engineX + rad * .23, upperFront, mount.z],
          [engineX + rad * .25, upperBack, mount.z], [engineX - rad * .25, upperBack, mount.z]];
        const lower = [[engineX - rad * .25, start + rad * .92, lowerHeight],
          [engineX + rad * .25, start + rad * .92, lowerHeight],
          [engineX + rad * .24, end - rad * .46, lowerHeight], [engineX - rad * .24, end - rad * .46, lowerHeight]];
        for (let i = 0; i < 4; i++) {
          const next = (i + 1) % 4;
          face([upper[i], lower[i], lower[next], upper[next]], '#aebbbd');
        }
      } else {
        const attach = height + radius * .11;
        slab([[engineX - rad * .28, start + rad * .40, attach], [engineX + rad * .28, start + rad * .40, attach],
          [engineX + rad * .25, end - rad * .22, attach], [engineX - rad * .25, end - rad * .22, attach]],
        Math.max(.12, attach - center), '#aebbbd', '#718589');
      }
      const chevrons = config?.chevrons;
      const segments = chevrons ? 24 : 14;
      const cowlStart = faces.length;
      const rows = tube(engineX, [
        [start, center, rad * .86, rad * .86], [start + rad * .22, center, rad * .97, rad * .97],
        [start + rad * 1.02, center, rad, rad], [end - rad * 1.07, center, rad * .86, rad * .86],
        [end, center, rad * (chevrons ? .72 : .57), rad * (chevrons ? .72 : .57)],
      ], segments, (row, angle) => {
        if (row === 1) return titanium;
        if (paint.engineBelly && Math.sin(angle) < -.22) return paint.engineBelly;
        return paint.engine ?? paint.body;
      },
      { endSerration: chevrons ? rad * .22 : 0, flatBottom: config?.flatBottom });
      if (paint.scheme === 'qantas' && !prop) {
        const panel = faces[cowlStart + 2 * segments + (side > 0 ? 0 : segments / 2 - 1)];
        panel.ink = {
          origin: [engineX + side * rad, start + rad * 1.16, center + rad * .25],
          u: [0, rad * 1.10, 0], v: [0, 0, -rad * .44],
          draw(ctx, detail) {
            if (!detail) return;
            ctx.fillStyle = '#cf1422';
            ctx.beginPath();
            ctx.ellipse(.5, .54, .32, .45, 0, 0, 2 * Math.PI);
            ctx.fill();
            paintTailBadge(ctx, 'kangaroo', side > 0);
          },
        };
      }
      const intake = face(rows[0], '#435a60');
      face([...rows.at(-1)].reverse(), '#465960');
      if (chevrons) {
        const nozzle = tube(engineX, [[end - .05, center, rad * .46, rad * .45],
          [end + rad * .42, center, rad * .31, rad * .31]], 14, () => '#677b85');
        face([...nozzle[1]].reverse(), '#34454f');
      }
      intake.ink = { origin: [engineX, start - .015, center], u: [rad * .81, 0, 0],
        v: [0, 0, -rad * .81 * (config?.flatBottom ?? 1)], draw(ctx, detail) {
        ctx.fillStyle = '#23383f';
        ctx.beginPath();
        ctx.arc(0, 0, .96, 0, Math.PI * 2);
        ctx.fill();
        if (detail) {
          ctx.strokeStyle = '#63777a';
          ctx.lineWidth = .09;
          for (let i = 0; i < 5; i++) {
            ctx.rotate(Math.PI * 2 / 5);
            ctx.beginPath();
            ctx.moveTo(.23, 0);
            ctx.lineTo(.8, .26);
            ctx.stroke();
          }
        }
        ctx.fillStyle = '#b7c3be';
        ctx.beginPath();
        ctx.arc(0, 0, .24, 0, Math.PI * 2);
        ctx.fill();
      } };
      if (family === 'prop') {
        const y = start - width * .15;
        const blade = [[engineX - width * .71, y, center - .12], [engineX + width * .74, y, center + .10],
          [engineX + width * .70, y, center + .22], [engineX - width * .72, y, center + .04]];
        face(blade, '#394b51');
        face([...blade].reverse(), '#394b51');
      }
    }

    if (shape?.engine) {
      const engine = shape.engine;
      const center = engine.ground + engine.radius * (engine.flatBottom ?? 1);
      function underWing(spanRatio, rad, motorHeight) {
        const across = span * spanRatio;
        const fraction = (across - Math.abs(inner)) / (Math.abs(tip) - Math.abs(inner));
        const index = sections.findIndex(([station]) => station > fraction);
        const a = sections[index - 1];
        const b = sections[index];
        const amount = (fraction - a[0]) / (b[0] - a[0]);
        const at = a.map((value, i) => value + (b[i] - value) * amount);
        const [, front, z] = wingPoint(at, false);
        const [, back] = wingPoint(at, true);
        motor(across, front - engine.length * .74, rad, motorHeight, engine, { front, back, z });
      }
      underWing(engine.span, engine.radius, center);
      if (engine.outer) {
        const outer = engine.outer;
        underWing(outer.span, outer.radius, center + .31);
      }
    } else if (family === 'rearJet') motor(radius * 1.49, length * .234, width * .28, base + radius * .05);
    else if (family !== 'light') {
      const motorHeight = prop ? height - radius * .10 : height - radius * .39;
      motor(span * .202, wingRoot - length * .065, width * (prop ? .25 : .31), motorHeight);
      if (family === 'quad') motor(span * .337, wingRoot + length * .014, width * .287, motorHeight + radius * .08);
    }

    const gear = side * radius * .96;
    const gearStart = faces.length;
    gearSlab([[gear - .35, length * .082, .76], [gear + .35, length * .082, .76],
      [gear + .35, length * .116, .76], [gear - .35, length * .116, .76]], .76);
    if (shape) {
      for (let i = gearStart; i < faces.length; i++) faces[i].overviewOnly = true;
      if (doubleDeck) {
        bogie(side * width * .82, length * .067, 2, .57, base - .65);
        bogie(side * width * .295, length * .145, 3, .63, base - upright * .57);
      } else {
        const wide = family === 'wide';
        bogie(gear, length * .058, type === 'A35K' ? 3 : wide ? 2 : 1, wide ? .57 : .49,
          base - radius * .39);
      }
    }
  }

  lights.push({ pos: [0, nose + length * .17, base - radius * .3], color: '#fff4cc', kind: 'landing' });

  const finStart = tail - length * .233;
  const finSpan = length * .222;
  const finHeight = shape ? shape.tailHeight - (base + radius * .34) : Math.max(width * 1.39, length * .121);
  for (const side of [-1, 1]) {
    const x = side * radius * .135;
    const z = base + radius * .34;
    let fin = [[x, finStart, z], [x, finStart + finSpan * .46, z + finHeight],
      [x, finStart + finSpan * .74, z + finHeight * .99], [x, finStart + finSpan, z]];
    if (normalFor(fin)[0] * side < 0) fin = fin.reverse();
    const panel = face(fin, paint.tail);
    panel.tailFin = true;
    const mirrored = side === 1;
    const start = mirrored ? finStart + finSpan : finStart;
    panel.ink = { origin: [x + side * .025, start, z + finHeight], u: [0, -side * finSpan, 0], v: [0, 0, -finHeight], draw(ctx) {
      const outline = [[0, 1], [.46, 0], [.74, .01], [1, 1]];
      ctx.beginPath();
      ctx.moveTo(mirrored ? 1 : 0, 1);
      for (const [u, v] of outline.slice(1)) ctx.lineTo(mirrored ? 1 - u : u, v);
      ctx.closePath();
      ctx.clip();
      paintTailBadge(ctx, paint.badge, mirrored);
    } };
  }

  const frontGearStart = faces.length;
  gearSlab([[-.27, nose + length * .19, .66], [.27, nose + length * .19, .66],
    [.27, nose + length * .216, .66], [-.27, nose + length * .216, .66]], .66);
  if (shape) {
    for (let i = frontGearStart; i < faces.length; i++) faces[i].overviewOnly = true;
    bogie(0, nose + length * .16, 1, width * .079, base - radius * .76);
  }
  return sprite({ length, family, doubleDeck, cockpit: shape?.cockpit, paint });
}

export function renderAircraft(canvas, art, {
  heading,
  pitch,
  detail,
  theme = 'day',
  airborne = false,
  gearDown = true,
  climb = 0,
  landingLight = false,
}) {
  const dimension = detail ? 360 : 96;
  if (canvas.width !== dimension || canvas.height !== dimension) canvas.width = canvas.height = dimension;
  const ctx = canvas.getContext('2d');
  const metresPerPixel = art.canvasMetres / dimension;
  const palette = lighting[theme] ?? lighting.day;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, dimension, dimension);
  ctx.translate(dimension * .5, dimension * .5);
  ctx.scale(1 / metresPerPixel, 1 / metresPerPixel);

  const angle = heading * Math.PI / 180;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const climbDeg = Math.max(-maxClimb, Math.min(maxClimb, Number(climb) || 0));
  const climbRad = climbDeg * Math.PI / 180;
  const sinC = Math.sin(climbRad), cosC = Math.cos(climbRad);
  const bodyPos = climbDeg ? ([x, y, z]) => [x, y * cosC + z * sinC, -y * sinC + z * cosC] : (p) => p;
  const tilt = Math.sqrt(1 - pitch * pitch) * relief;
  const world = (p) => {
    const [x, y, z] = bodyPos(p);
    return [x * cos - y * sin, x * sin + y * cos, z];
  };
  const screen = ([x, y, z]) => [x, y * pitch - z * tilt, y * tilt + z * pitch];
  const project = (position) => screen(world(position));
  const facing = (normal) => screen(world(normal))[2];
  const drawables = [];
  const texture = art.skin && fuselageTexture(art.skin, detail ? theme : null);
  const visibleFace = (face) => (!face.gear || gearDown)
    && (!face.detailOnly || detail) && (!face.overviewOnly || !detail);

  function paintOnSurface(mark) {
    const [x, y] = project(mark.origin);
    const u = project(mark.u);
    const v = project(mark.v);
    ctx.save();
    ctx.transform(u[0], u[1], v[0], v[1], x, y);
    mark.draw(ctx, detail, theme);
    ctx.restore();
  }

  if (!airborne) {
    ctx.beginPath();
    for (const face of art.faces) {
      if (!visibleFace(face)) continue;
      const { points } = face;
      const shadow = points.map((p) => {
        const [x, y, z] = world(p);
        return screen([x + z * shadowOffset[0], y + z * shadowOffset[1], 0]);
      });
      const area = shadow.reduce((s, p, i) => {
        const q = shadow[(i + 1) % shadow.length];
        return s + p[0] * q[1] - p[1] * q[0];
      }, 0);
      if (area < 0) shadow.reverse();
      appendPath(ctx, shadow);
    }
    ctx.fillStyle = palette.shadow;
    ctx.fill();
  }

  for (const face of art.faces) {
    if (!visibleFace(face)) continue;
    if (facing(face.normal) < .004) continue;
    const points = face.points.map(project);
    const depth = points.reduce((sum, point) => sum + point[2], 0) / points.length;
    drawables.push({ depth, points, face });
  }
  drawables.sort((a, b) => a.depth - b.depth);
  for (const { points, face } of drawables) {
    const textured = face.uv && detail;
    const up = world(face.normal)[2];
    const surface = face.uv ? 1 : .91 + .105 * Math.max(up, 0) + .05 * Math.min(up, 0);
    const shade = textured ? 1 : palette.shade * (theme === 'night' && face.tailFin ? 1.18 : surface);
    const baseColor = face.uv ? fuselageColor(texture, face.uv) : face.color;
    const color = 'rgb(' + baseColor.map((n, i) =>
      Math.min(255, Math.round(n * shade * (textured ? 1 : palette.tint[i])))).join(',') + ')';
    ctx.beginPath();
    appendPath(ctx, points);
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = metresPerPixel * .5;
    ctx.stroke();
    ctx.fill();
    if (textured) paintFuselageFace(ctx, texture, face.uv, points, metresPerPixel * .85);
    if (face.ink) {
      ctx.save();
      ctx.clip();
      paintOnSurface(face.ink);
      ctx.restore();
    }
  }
  if (detail) {
    for (const decal of art.decals) {
      if (facing(decal.normal) > .21) paintOnSurface(decal);
    }
  }
  // Paint the contour behind the sprite so internal mesh edges stay hidden.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.beginPath();
  for (const { points } of drawables) appendPath(ctx, points);
  ctx.fillStyle = palette.backing;
  ctx.fill();
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = metresPerPixel * (detail ? 2.15 : 1.7);
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
  if (theme !== 'day' && art.lights?.length) {
    for (const item of art.lights) {
      if (item.kind === 'landing' && !landingLight) continue;
      const [lx, ly] = project(item.pos);
      const radius = lampRadius(item.kind, art.metres);
      ctx.fillStyle = item.color + '44';
      ctx.beginPath();
      ctx.arc(lx, ly, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function appendPath(ctx, points) {
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}
