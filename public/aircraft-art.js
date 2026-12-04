import { airlinePaint, paintTailBadge } from './aircraft-liveries.js';

// Original illustrations based on the proportions of common YMML aircraft.
// Dimensions are representative for each ICAO type family.
const AIRFRAMES = {
  A20N: [38, 36, 4, 'jet'], A21N: [45, 36, 4, 'jet'],
  A306: [54, 45, 5.6, 'wide'], A30B: [54, 45, 5.6, 'wide'],
  A319: [34, 34, 4, 'jet'], A320: [38, 35, 4, 'jet'], A321: [45, 36, 4, 'jet'],
  A332: [59, 60, 5.6, 'wide'], A333: [64, 60, 5.6, 'wide'],
  A339: [64, 64, 5.6, 'wide'], A343: [64, 60, 5.6, 'quad'], A346: [75, 63, 5.6, 'quad'],
  A359: [67, 65, 6, 'wide'], A35K: [74, 65, 6, 'wide'],
  A388: [73, 80, 7, 'quad'],
  BCS1: [35, 35, 3.7, 'jet'], BCS3: [39, 35, 3.7, 'jet'],
  B712: [38, 28, 3.3, 'rearJet'],
  B733: [33, 29, 3.8, 'jet'], B734: [36, 29, 3.8, 'jet'],
  B737: [34, 34, 3.8, 'jet'], B738: [40, 36, 3.8, 'jet'], B739: [42, 36, 3.8, 'jet'],
  B38M: [40, 36, 3.8, 'jet'], B39M: [42, 36, 3.8, 'jet'],
  B744: [71, 64, 6.5, 'quad'], B748: [76, 68, 6.5, 'quad'],
  B752: [47, 38, 3.8, 'jet'], B753: [54, 38, 3.8, 'jet'],
  B762: [49, 48, 5, 'wide'], B763: [55, 48, 5, 'wide'],
  B772: [64, 61, 6.2, 'wide'], B773: [74, 61, 6.2, 'wide'],
  B77L: [64, 65, 6.2, 'wide'], B77W: [74, 65, 6.2, 'wide'],
  B788: [57, 60, 5.8, 'wide'], B789: [63, 60, 5.8, 'wide'], B78X: [68, 60, 5.8, 'wide'],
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
  A139: [14, 14, 2.5, 'heli'], EC35: [12, 10, 2.2, 'heli'],
  EC45: [13, 11, 2.3, 'heli'], B412: [13, 14, 2.4, 'heli'],
  S76: [13, 13, 2.4, 'heli'], R44: [9, 10, 1.8, 'heli'],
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
const light = [-.48, -.31, .82];
const titanium = '#9eacb0';
const alloy = '#d1d8d9';
const rubber = '#303c42';
const glass = '#294553';

export function aircraftArtwork(aircraft) {
  const type = String(aircraft.type ?? '').toUpperCase();
  const category = String(aircraft.category ?? '').toUpperCase();
  const model = type === 'GND' ? GENERIC.C2 : (AIRFRAMES[type] ?? GENERIC[category] ?? GENERIC.A3);
  const paint = airlinePaint(aircraft);
  if (!models.has(model)) models.set(model, new Map());
  const variations = models.get(model);
  if (!variations.has(paint)) variations.set(paint, buildModel(model, paint));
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

function buildModel([length, span, width, family], paint) {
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

  function tube(x, rings, segments, material) {
    const rows = rings.map(([y, center, rx, rz]) => Array.from({ length: segments }, (_, i) => {
      const a = 2 * Math.PI * i / segments;
      return [x + rx * Math.cos(a), y, center + rz * Math.sin(a)];
    }));
    for (let row = 1; row < rows.length; row++) {
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        const points = [rows[row - 1][i], rows[row][i], rows[row][next], rows[row - 1][next]];
        face(points, material(row, (2 * Math.PI * (i + .5)) / segments));
      }
    }
    return rows;
  }

  function decal(origin, u, v, normal, draw) {
    decals.push({ origin, u, v, normal, draw });
  }

  if (family === 'vehicle') {
    slab([[-radius, nose, 2.1], [radius, nose, 2.1], [radius, tail, 2.1], [-radius, tail, 2.1]], 1.7, '#e9deae', '#b2a66f');
    slab([[-radius * .88, nose + 1, 2.17], [radius * .88, nose + 1, 2.17],
      [radius * .88, nose + .38, 2.17], [-radius * .88, nose + .38, 2.17]], .1, glass);
    slab([[-.18, -.25, 2.38], [.18, -.25, 2.38], [.18, .16, 2.38], [-.18, .16, 2.38]], .21, '#ed9c26');
    lights.push({ pos: [0, -.05, 2.45], color: '#ffb84d', kind: 'nav' });
    lights.push({ pos: [0, nose, 1.5], color: '#fff4cc', kind: 'landing' });
    return { faces, decals, lights, metres: Math.max(length, span) * 1.15, family };
  }

  const bodyStations = [-.5, -.488, -.471, -.445, -.418, -.371, -.30, .24, .28, .336, .40, .46, .50];
  const profile = [.018, .32, .57, .78, .91, .98, 1, 1, .99, .9, .68, .34, .045];
  const upright = radius * (family === 'quad' && span > length ? 1.16 : 1);
  tube(0, bodyStations.map((station, i) => [
    station * length, base + Math.max(0, station - .27) * radius * 2.1,
    radius * profile[i], upright * profile[i],
  ]), 20, (row, angle) => {
    const z = Math.sin(angle);
    if (row === 4 && z > .27 && z < .90) return z > .65 ? '#375364' : glass;
    if (paint.rear && row >= 9) {
      if (row === 9 && paint.badge === 'kangaroo') return z > .37 ? paint.rear : '#c6cdd0';
      return paint.rear;
    }
    if (paint.stripe && row > 3 && row < 12 && Math.abs(z) < .29) return paint.stripe[z < 0 ? 1 : 0] ?? paint.stripe[0];
    if (z < -.42) return paint.body === '#f9f8ef' ? '#b5bec0' : paint.body;
    return paint.body;
  });

  for (const side of [-1, 1]) {
    const wingRoot = -length * (prop ? .16 : .15);
    const tip = side * span / 2;
    const sweep = prop ? .072 : family === 'wide' ? .275 : family === 'quad' ? .24 : .216;
    const wingTip = wingRoot + length * sweep;
    const height = prop ? base + radius * .75 : base - radius * .43;
    const inner = side * radius * .62;

    if (family !== 'heli') {
      const planform = [
        [inner, wingRoot, height], [tip * .44, wingRoot + length * .075, height + .29],
        [tip * .955, wingTip, height + width * .35], [tip, wingTip + length * .024, height + width * .36],
        [tip * .66, length * (prop ? .023 : .132), height + width * .23],
        [tip * .38, length * (prop ? .046 : .16), height + .28], [inner, length * .19, height],
      ];
      const wingSkin = slab(planform, width * .145, alloy, '#77898f');
      wingSkin.ink = { origin: [inner, wingRoot, height], u: [tip - inner, 0, width * .35],
        v: [0, length * .34, 0], draw(ctx, detail) {
          if (!detail) return;
          ctx.lineWidth = .0075;
          ctx.strokeStyle = '#566b745e';
          for (const [start, end] of [[.11, .35], [.35, .61], [.61, .85]]) {
            ctx.beginPath();
            ctx.moveTo(start, .87 - start * .31);
            ctx.lineTo(end, .87 - end * .31);
            ctx.lineTo(end + .028, .77 - end * .26);
            ctx.lineTo(start + .022, .76 - start * .26);
            ctx.closePath();
            ctx.stroke();
          }
          ctx.strokeStyle = '#f9fbecbb';
          ctx.beginPath();
          ctx.moveTo(.06, .074);
          ctx.quadraticCurveTo(.45, .16, .94, sweep / .34 + .019);
          ctx.stroke();
          ctx.strokeStyle = '#75878c62';
          ctx.beginPath();
          ctx.moveTo(.20, .28);
          ctx.lineTo(.70, .40);
          ctx.lineTo(.83, .51);
          ctx.stroke();
        } };
      slab([[tip * .42, length * .137, height + .36], [tip * .86, wingTip + length * .038, height + width * .32],
        [tip * .86, wingTip + length * .027, height + width * .33], [tip * .38, length * .106, height + .37]], .05, '#a0aeb2');
      const fin = prop ? .43 : family === 'wide' ? .60 : .92;
      const winglet = [[tip * .965, wingTip - .55, height + width * .35],
        [tip * 1.015, wingTip + .14, height + width * fin],
        [tip * 1.024, wingTip + 1.02, height + width * (fin - .05)], [tip * .995, wingTip + length * .026, height + width * .35]];
      face(winglet, paint.tip ?? '#637b87');
      face([...winglet].reverse(), paint.tip ?? '#637b87');
      const lamp = side < 0 ? '#f88473' : '#79eeb5';
      const lx = tip * .963, ly = wingTip + length * .013, lz = height + width * .39;
      slab([[lx - .26, ly - .2, lz], [lx + .26, ly - .2, lz], [lx + .26, ly + .2, lz], [lx - .26, ly + .2, lz]], .09, lamp);
      lights.push({ pos: [lx, ly, lz], color: side < 0 ? '#ff6f61' : '#57f2a6', kind: 'nav' });

      const tTail = prop || family === 'rearJet';
      const hz = tTail ? base + radius * 2.06 : base + radius * .22;
      slab([[inner, tail - length * .205, hz], [tip * .38, tail - length * .117, hz + radius * .15],
        [tip * .40, tail - length * .064, hz + radius * .20], [inner, tail - length * .057, hz]],
      radius * .12, alloy, '#87999e');

      function motor(across, start, scale, center) {
        const rad = width * scale;
        const end = start + length * (prop ? .19 : .139);
        const engineX = side * across;
        const attach = height + radius * .11;
        slab([[engineX - rad * .28, start + rad * .40, attach], [engineX + rad * .28, start + rad * .40, attach],
          [engineX + rad * .25, end - rad * .22, attach], [engineX - rad * .25, end - rad * .22, attach]],
        Math.max(.12, attach - center), '#aebbbd', '#718589');
        const rows = tube(side * across, [
          [start, center, rad * .86, rad * .86], [start + rad * .22, center, rad * .97, rad * .97],
          [start + width * .28, center, rad, rad], [end - width * .30, center, rad * .83, rad * .83],
          [end, center, rad * .57, rad * .57],
        ], 14, (row) => row === 1 || row === 4 ? titanium : paint.engine ?? paint.body);
        const intake = face(rows[0], '#435a60');
        face([...rows.at(-1)].reverse(), '#465960');
        intake.ink = { origin: [engineX, start - .015, center], u: [rad * .81, 0, 0], v: [0, 0, -rad * .81], draw(ctx) {
          ctx.fillStyle = '#23383f';
          ctx.beginPath();
          ctx.arc(0, 0, .96, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#586e71';
          ctx.lineWidth = .09;
          for (let i = 0; i < 7; i++) {
            ctx.rotate(Math.PI * 2 / 7);
            ctx.beginPath();
            ctx.moveTo(.23, 0);
            ctx.lineTo(.8, .26);
            ctx.stroke();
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

      if (family === 'rearJet') motor(radius * 1.49, length * .234, .28, base + radius * .05);
      else if (family !== 'light') {
        const motorHeight = prop ? height - radius * .10 : height - radius * .39;
        motor(span * .202, wingRoot - length * .065, prop ? .25 : .31, motorHeight);
        if (family === 'quad') motor(span * .337, wingRoot + length * .014, .287, motorHeight + radius * .08);
      }
    }

    if (family === 'heli') continue;
    const gear = side * radius * .96;
    gearSlab([[gear - .35, length * .082, .76], [gear + .35, length * .082, .76],
      [gear + .35, length * .116, .76], [gear - .35, length * .116, .76]], .76);

    const horizon = Math.sin(Math.PI / 6);
    const labelRadius = radius * .88;
    // Mirrored side panels keep titles readable when an aircraft turns.
    const yStart = side === 1 ? nose + length * .37 : nose + length * .16;
    decal([side * labelRadius, yStart, base + upright * (horizon + .17)], [0, -side * length * .215, 0],
      [side * radius * .18, 0, -upright * .52], [side * .87, 0, .5], (ctx, detail) => {
        if (!paint.title || !detail) return;
        ctx.fillStyle = paint.ink ?? '#283a4b';
        ctx.font = 'bold .92px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(paint.title, .5, .61, 1);
      });
    const windowRows = family === 'quad' && span > length ? [.12, .49] : [.13];
    for (const row of windowRows) {
      decal([side * radius * (row > .4 ? .87 : .98), nose + length * .159, base + upright * row],
        [0, length * .58, 0], [0, 0, -width * .10], [side, 0, row], (ctx, detail, theme) => {
          if (!detail) return;
          ctx.fillStyle = theme === 'night' ? '#ffd98a' : theme === 'dusk' ? '#e9c17a' : '#425561';
          for (let i = 0; i < (length > 55 ? 30 : 23); i++) ctx.fillRect(i / (length > 55 ? 30 : 23), 0, .013, .49);
          ctx.strokeStyle = '#647985';
          ctx.lineWidth = .016;
          for (const x of [0, .46, .94]) ctx.strokeRect(x, -.21, .029, .95);
        });
    }
  }

  if (family === 'heli') {
    const across = span * .47;
    slab([[-across, -1, base + radius * 1.46], [across, -1, base + radius * 1.46],
      [across, -.68, base + radius * 1.46], [-across, -.68, base + radius * 1.46]], .08, '#475b60');
    lights.push({ pos: [0, tail * .85, base + radius * 1.1], color: '#ff6f61', kind: 'nav' });
  }
  lights.push({ pos: [0, nose + length * .17, base - radius * .3], color: '#fff4cc', kind: 'landing' });

  const finStart = tail - length * .233;
  const finSpan = length * .222;
  const finHeight = Math.max(width * 1.39, length * .121);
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

  gearSlab([[-.27, nose + length * .19, .66], [.27, nose + length * .19, .66],
    [.27, nose + length * .216, .66], [-.27, nose + length * .216, .66]], .66);
  return { faces, decals, lights, metres: Math.max(length, span) * 1.15, family };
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
  if (canvas.width !== dimension) canvas.width = canvas.height = dimension;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, dimension, dimension);
  ctx.translate(dimension * .5, dimension * .5);
  ctx.scale(dimension / art.metres, dimension / art.metres);

  const angle = heading * Math.PI / 180;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const climbDeg = Math.max(-8, Math.min(8, Number(climb) || 0));
  const climbRad = climbDeg * Math.PI / 180;
  const sinC = Math.sin(climbRad), cosC = Math.cos(climbRad);
  const bodyPos = climbDeg ? ([x, y, z]) => [x, y * cosC + z * sinC, -y * sinC + z * cosC] : (p) => p;
  const tilt = Math.sqrt(1 - pitch * pitch);
  const world = (p) => {
    const [x, y, z] = bodyPos(p);
    return [x * cos - y * sin, x * sin + y * cos, z];
  };
  const screen = ([x, y, z]) => [x, y * pitch - z * tilt, y * tilt + z * pitch];
  const project = (position) => screen(world(position));
  const facing = (normal) => screen(world(normal))[2];
  const drawables = [];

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
    for (const { points } of art.faces) {
      const shadow = points.map((p) => {
        const [x, y, z] = world(p);
        return screen([x + z * .54, y + z * .42, 0]);
      });
      const area = shadow.reduce((s, p, i) => {
        const q = shadow[(i + 1) % shadow.length];
        return s + p[0] * q[1] - p[1] * q[0];
      }, 0);
      if (area < 0) shadow.reverse();
      appendPath(ctx, shadow);
    }
    ctx.fillStyle = theme === 'night' ? '#0e161858' : theme === 'dusk' ? '#1b26264c' : detail ? '#273a3742' : '#263a374b';
    ctx.fill();
  }

  for (const face of art.faces) {
    if (face.gear && !gearDown) continue;
    if (facing(face.normal) < .004) continue;
    const points = face.points.map(project);
    const depth = points.reduce((sum, point) => sum + point[2], 0) / points.length;
    drawables.push({ depth, points, face });
  }
  drawables.sort((a, b) => a.depth - b.depth);
  const tint = theme === 'night' ? [0.80, 0.88, 1.04] : theme === 'dusk' ? [1.06, 0.94, 0.84] : [1, 1, 1];
  for (const { points, face } of drawables) {
    const normal = world(face.normal);
    const diffuse = Math.max(0, normal.reduce((sum, n, i) => sum + n * light[i], 0));
    const shade = theme === 'night'
      ? .44 + diffuse * .36 + (face.tailFin ? .26 : 0)
      : theme === 'dusk'
        ? .56 + diffuse * .44
        : .66 + diffuse * .4;
    const faceTint = theme === 'night' && face.tailFin ? [1.02, 0.96, 0.90] : tint;
    const color = 'rgb(' + face.color.map((n, i) => Math.min(255, Math.round(n * shade * faceTint[i]))).join(',') + ')';
    ctx.beginPath();
    appendPath(ctx, points);
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = .115;
    ctx.stroke();
    ctx.fill();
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
  if (theme !== 'day' && art.lights?.length) {
    for (const item of art.lights) {
      if (item.kind === 'landing' && !landingLight) continue;
      const [lx, ly] = project(item.pos);
      const radius = (item.kind === 'landing' ? 3.2 : 1.7) * Math.max(1, art.metres / 42);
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
