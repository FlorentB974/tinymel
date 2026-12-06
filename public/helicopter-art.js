import { paintTailBadge } from './aircraft-liveries.js';

// Airframe length, main rotor diameter, and approximate cabin width in metres.
// The first set preserves the existing marker scale for these ICAO types.
export const HELICOPTER_AIRFRAMES = {
  A139: [14, 14, 2.5, 'heli'],
  EC35: [12, 10, 2.2, 'heli'],
  EC45: [13, 11, 2.3, 'heli'],
  H145D2: [13, 11, 2.3, 'heli'],
  H145: [13, 11, 2.3, 'heli'],
  BK17: [10, 11, 2.1, 'heli'],
  B412: [13, 14, 2.4, 'heli'],
  B407: [11, 11, 1.8, 'heli'],
  S76: [13, 13, 2.4, 'heli'],
  R44: [9, 10, 1.8, 'heli'],
  R22: [6.4, 7.7, 1.3, 'heli'],
  AS50: [11, 11, 1.9, 'heli'],
  EC30: [11, 11, 2.3, 'heli'],
};

const TYPE_ALIASES = { AW139: 'A139', H135: 'EC35', EC135: 'EC35', EC145: 'EC45', BK117: 'BK17',
  H125: 'AS50', AS350: 'AS50', H130: 'EC30', EC130: 'EC30' };

// ICAO EC45 covers the older EC145 and later H145 variants. Prefer the more
// precise name in the feed when present, retaining the ICAO model otherwise.
export function helicopterType(type, description = '') {
  const code = TYPE_ALIASES[type] ?? type;
  if (!code || code === 'HELI' || code === 'UNKNOWN') {
    const label = String(description ?? '').toUpperCase();
    const named = label.match(/\b(AW139|H135|EC135|H145|EC145|BK117|B412|B407|S76|R44|R22|H125|AS350|H130|EC130)\b/)?.[1];
    if (named) return TYPE_ALIASES[named] ?? named;
    if (/\b(?:HELICOPTER|ROTORCRAFT)\b/.test(label)) return 'HELI';
  }
  if (code !== 'EC45' && code !== 'BK17') return code;
  if (/\b(?:(?:BK\s?117|H\s?145)[\s-]*D[\s-]*2|EC\s?145[\s-]*T2)\b/i.test(description)) return 'H145D2';
  if (/\b(?:H\s?145|BK\s?117[\s-]*D[\s-]*3)\b/i.test(description)) return 'H145';
  return code;
}

// Cabin proportions set the recognizable differences between rotorcraft with
// similar overall dimensions. The open tail rotors use their own blade count.
const PROFILES = {
  A139: { blades: 5, tailBlades: 4, wheels: true, roof: 1.04, nose: .48, cabin: .13 },
  EC35: { blades: 4, duct: true, roof: .94, nose: .39, cabin: .14 },
  EC45: { blades: 4, tailBlades: 2, roof: .98, nose: .43, cabin: .13 },
  H145D2: { blades: 4, duct: true, roof: .98, nose: .43, cabin: .13 },
  H145: { blades: 5, duct: true, roof: .98, nose: .43, cabin: .13 },
  BK17: { blades: 4, tailBlades: 2, roof: 1.05, nose: .43, cabin: .14 },
  B412: { blades: 4, tailBlades: 2, roof: 1.12, nose: .41, cabin: .12 },
  B407: { blades: 4, tailBlades: 2, roof: .96, nose: .43, cabin: .10 },
  S76: { blades: 4, tailBlades: 4, wheels: true, roof: .94, nose: .49, cabin: .15 },
  R44: { blades: 2, tailBlades: 2, roof: .82, nose: .36, cabin: .08 },
  R22: { blades: 2, tailBlades: 2, roof: .81, nose: .37, cabin: .07 },
  AS50: { blades: 3, tailBlades: 2, roof: .91, nose: .42, cabin: .12 },
  EC30: { blades: 3, duct: true, roof: .92, nose: .44, cabin: .10 },
};

const generic = { blades: 4, tailBlades: 2, roof: 1, nose: .43, cabin: .12 };
const twoPi = 2 * Math.PI;
const glass = '#243947';
const steel = '#576367';
const charcoal = '#303c43';
const rotorTip = '#e8e0c4';

export function buildHelicopter(type, length, span, width, paint, { face, slab, tube, gearSlab, decal, lights }) {
  const { blades, tailBlades, duct, wheels, roof, nose, cabin } = PROFILES[type] ?? generic;
  const tipY = length * .46;
  const cabinZ = width * .66;
  const cabinRadius = width / 2;
  const crown = cabinZ + cabinRadius * roof;
  const tailZ = cabinZ + width * .22;
  const boom = paint.rear ?? paint.body;
  const belt = paint.accent ?? paint.stripe?.[0] ?? paint.tail;
  const belly = paint.belly ?? paint.body;
  const engine = paint.engine ?? paint.body;
  const r = width * .18;
  const roundedNose = -length * nose;
  const glazing = (row, angle) => {
    const z = Math.sin(angle);
    const frontWindow = row <= 3 && z >= .25 && z < .99;
    const cabinWindow = (row === 4 || row === 6 || row === 8) && z >= .05 && z <= .69;
    if (frontWindow || cabinWindow) return z > .64 ? '#46636e' : glass;
    if (paint.scheme === 'ambulance') {
      if (z > .72 && row < 6) return belt;
      if ((row < 4 && z < -.30) || (row > 6 && z < -.17)) return row < 4 ? belt : boom;
      if (row > 6 && z < .04) return paint.accent2 ?? belt;
    }
    if (paint.scheme === 'police') {
      if (row < 3 || z < -.42 || row > 9) return belly;
      if (z < -.18) return belt;
    }
    if (z < -.52) return belly;
    if (z > -.52 && z < -.21) return belt;
    return paint.body;
  };
  tube(0, [
    [roundedNose, cabinZ * .78, .10 * cabinRadius, .11 * cabinRadius],
    [roundedNose + length * .035, cabinZ * .90, .52 * cabinRadius, .44 * cabinRadius],
    [roundedNose + length * .10, cabinZ, .89 * cabinRadius, .79 * roof * cabinRadius],
    [-length * .22, cabinZ, .98 * cabinRadius, roof * cabinRadius],
    [-length * .134, cabinZ, cabinRadius, roof * cabinRadius],
    [-length * .119, cabinZ, cabinRadius, roof * cabinRadius],
    [-length * .032, cabinZ, cabinRadius, roof * cabinRadius],
    [-length * .017, cabinZ, cabinRadius, roof * cabinRadius],
    [length * .062, cabinZ, .97 * cabinRadius, .96 * roof * cabinRadius],
    [length * cabin, cabinZ, .78 * cabinRadius, .78 * roof * cabinRadius],
    [length * .206, tailZ, .34 * cabinRadius, .35 * cabinRadius],
  ], 24, glazing);

  tube(0, [
    [length * .15, tailZ, .45 * cabinRadius, .40 * cabinRadius],
    [length * .24, tailZ, .31 * cabinRadius, .29 * cabinRadius],
    [length * .36, tailZ + r * .17, .23 * cabinRadius, .22 * cabinRadius],
    [tipY, tailZ + r * .54, .15 * cabinRadius, .16 * cabinRadius],
  ], 12, (row, angle) => Math.sin(angle) < -.35 ? belly : (row === 2 && paint.scheme === 'ambulance' ? belt : boom));

  const stabiliserY = length * .325;
  const stabiliser = width * (duct ? .91 : .68);
  for (const side of [-1, 1]) {
    const x = side * stabiliser;
    slab([[0, stabiliserY, tailZ], [x, stabiliserY + r * .64, tailZ + r * .20],
      [x, stabiliserY + r * 1.18, tailZ + r * .20], [0, stabiliserY + r * 1.55, tailZ]],
    r * .18, paint.tail);
    const lamp = [x, stabiliserY + r, tailZ + r * .23];
    lights.push({ pos: lamp, color: side < 0 ? '#ff6f61' : '#57f2a6', kind: 'nav' });
  }

  const finBase = [[length * .335, tailZ - r * .42], [tipY, tailZ - r * .55]];
  const tailRotorZ = tailZ + r * 2.12;
  const tailRotorY = tipY - r * .30;
  const tailWidth = r * .26;
  function finPanel(points, color, side) {
    const panel = points.map(([y, z]) => [side * tailWidth, y, z]);
    if (side < 0) panel.reverse();
    const surface = face(panel, color);
    surface.tailFin = true;
    return surface;
  }

  for (const side of [-1, 1]) {
    if (!duct) {
      const finTop = tailRotorZ + r * .65;
      const fin = finPanel([finBase[0], finBase[1], [tipY, finTop], [tipY - r * 1.12, tailRotorZ + r * .55]], paint.tail, side);
      if (paint.scheme === 'police') {
        fin.ink = { origin: [side * tailWidth, tipY - r * 1.26, finTop], u: [0, r * 1.26, 0],
          v: [0, 0, -r * 1.14], draw(ctx) {
            ctx.fillStyle = paint.body;
            for (let row = 0; row < 2; row++) {
              for (let column = row; column < 4; column += 2) ctx.fillRect(column * .25, row * .5, .25, .5);
            }
          } };
      }
    } else {
      const outer = r * 1.57;
      const inner = outer * .61;
      const point = (index, radius) => {
        const a = twoPi * index / 12;
        return [tailRotorY + radius * Math.cos(a), tailRotorZ + radius * Math.sin(a)];
      };
      finPanel([finBase[0], finBase[1], point(10, outer), point(7, outer)], paint.tail, side);
      for (let i = 0; i < 12; i++) {
        finPanel([point(i, outer), point(i + 1, outer), point(i + 1, inner), point(i, inner)], paint.tail, side);
      }
    }
  }

  const tailDisc = r * (duct ? .89 : 1.65);
  const tailRotorX = duct ? 0 : -tailWidth * 1.7;
  const rotorPoint = (angle, radius, chord) => [
    tailRotorX,
    tailRotorY + Math.cos(angle) * radius - Math.sin(angle) * chord,
    tailRotorZ + Math.sin(angle) * radius + Math.cos(angle) * chord,
  ];
  const count = duct ? 8 : tailBlades;
  for (let i = 0; i < count; i++) {
    const angle = twoPi * i / count + .29;
    const blade = [rotorPoint(angle, 0, 0), rotorPoint(angle, tailDisc, -r * .11),
      rotorPoint(angle, tailDisc, r * .05), rotorPoint(angle, r * .28, r * .11)];
    face(blade, steel);
    face([...blade].reverse(), steel);
  }

  const shaftY = -length * .095;
  const shaftZ = crown + width * .56;
  tube(0, [[shaftY - r * 2.05, crown - r * .38, r * .53, r * .56],
    [shaftY - r * 1.25, crown, r * 1.55, r], [shaftY + r * 1.68, crown + r * .16, r * 1.69, r * 1.01],
    [shaftY + r * 2.97, crown - r * .16, r * 1.22, r * .57]], 12,
  (row, angle) => row === 3 && Math.sin(angle) > .24 ? '#4b585a' : engine);
  const hubRing = (radius) => Array.from({ length: 8 }, (_, i) => [
    radius * Math.cos(twoPi * i / 8), shaftY + radius * Math.sin(twoPi * i / 8), shaftZ,
  ]);
  slab(hubRing(r * .39), shaftZ - crown - r * .65, steel, charcoal);
  slab(hubRing(r * .59).map(([x, y, z]) => [x, y, z + r * .19]), r * .19, '#667475', steel);

  for (let i = 0; i < blades; i++) {
    const heading = twoPi * i / blades + .20;
    const arm = span * .49;
    const bladePoint = (distance, chord) => [
      Math.sin(heading) * distance + Math.cos(heading) * chord,
      shaftY + Math.cos(heading) * distance - Math.sin(heading) * chord,
      shaftZ - width * .06 * distance / arm,
    ];
    const strip = [bladePoint(r * .52, -r * .21), bladePoint(arm * .18, -r * .45),
      bladePoint(arm * .965, -r * .39), bladePoint(arm, -r * .05), bladePoint(arm * .98, r * .36),
      bladePoint(arm * .19, r * .42), bladePoint(r * .52, r * .20)];
    slab(strip, r * .095, charcoal, '#39464a');
    slab([bladePoint(arm * .91, -r * .38), bladePoint(arm * .95, -r * .37),
      bladePoint(arm * .95, r * .34), bladePoint(arm * .91, r * .35)].map(([x, y, z]) => [x, y, z + .012]),
    .012, rotorTip);
  }

  for (const side of [-1, 1]) {
    const x = side * width * (wheels ? .45 : .63);
    if (wheels) {
      const y = length * .005;
      slab([[x - r * .82, y - r * 1.55, cabinZ * .64], [x + r * .82, y - r * 1.21, cabinZ * .64],
        [x + r * .95, y + r * 1.72, cabinZ * .64], [x - r * .82, y + r * 1.78, cabinZ * .64]],
      r * .52, belly);
      const wheel = (wheelX, wheelY) => {
        const rim = (s) => Array.from({ length: 10 }, (_, i) => [wheelX + s * r * .31,
          wheelY + r * .73 * Math.cos(twoPi * i / 10), r * (.76 + .73 * Math.sin(twoPi * i / 10))]);
        const left = rim(-1);
        const right = rim(1);
        face([...left].reverse(), charcoal).gear = true;
        face(right, charcoal).gear = true;
        for (let i = 0; i < left.length; i++) {
          const next = (i + 1) % left.length;
          face([left[i], left[next], right[next], right[i]], '#394348').gear = true;
        }
        gearSlab([[wheelX - r * .13, wheelY - r * .20, cabinZ * .52],
          [wheelX + r * .13, wheelY - r * .20, cabinZ * .52], [wheelX + r * .13, wheelY + r * .27, cabinZ * .52],
          [wheelX - r * .13, wheelY + r * .27, cabinZ * .52]], cabinZ * .45);
      };
      wheel(x, y);
      if (side < 0) wheel(0, -length * .275);
    } else {
      const forward = -length * (nose - .078);
      const aft = length * .16;
      const skidZ = r * .36;
      slab([[x - r * .19, forward, skidZ + r * .55], [x + r * .19, forward, skidZ + r * .55],
        [x + r * .23, forward + r * 1.19, skidZ], [x + r * .23, aft, skidZ], [x - r * .23, aft, skidZ],
        [x - r * .23, forward + r * 1.19, skidZ]], r * .23, steel, charcoal);
      for (const y of [-length * .236, length * .047]) {
        slab([[side * width * .30, y - r * .17, cabinZ * .62], [side * width * .30, y + r * .17, cabinZ * .62],
          [x, y + r * .17, skidZ], [x, y - r * .17, skidZ]], r * .22, steel);
      }
    }

    if (paint.title) {
      const y = -length * (side > 0 ? .002 : .196);
      decal([side * cabinRadius * 1.01, y, cabinZ - r * .53], [0, -side * length * .19, 0],
        [0, 0, -r * .61], [side, 0, .05], (ctx) => {
          ctx.fillStyle = paint.ink ?? '#243947';
          ctx.font = 'bold .81px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(paint.title, .5, .82, .96);
        });
    }
    if (paint.registration || paint.badge === 'policeChecks') {
      const forward = length * .235;
      const aft = length * .345;
      const across = side * cabinRadius * .33;
      decal([across, side > 0 ? aft : forward, tailZ + r * .22], [0, -side * (aft - forward), 0],
        [0, 0, -r * .49], [side, 0, .10], (ctx) => {
          if (paint.badge === 'policeChecks') paintTailBadge(ctx, paint.badge, false);
          if (!paint.registration) return;
          ctx.fillStyle = paint.regInk ?? '#e6edef';
          ctx.font = 'bold .45px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(paint.registration, .5, paint.badge === 'policeChecks' ? .91 : .64, .97);
        });
    }
  }

  lights.push({ pos: [0, tipY, tailRotorZ + r * .82], color: '#ff6462', kind: 'nav' });
  lights.push({ pos: [0, roundedNose + r * .59, cabinZ * .54], color: '#fff4cc', kind: 'landing' });
}
