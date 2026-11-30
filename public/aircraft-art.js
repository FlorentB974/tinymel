// Original illustrations based on the proportions of common YMML aircraft.
// Dimensions are representative for each ICAO type family.
const AIRFRAMES = {
  A20N: [38, 36, 4, 'jet'], A21N: [45, 36, 4, 'jet'],
  A319: [34, 34, 4, 'jet'], A320: [38, 35, 4, 'jet'], A321: [45, 36, 4, 'jet'],
  A332: [59, 60, 5.6, 'wide'], A333: [64, 60, 5.6, 'wide'],
  A339: [64, 64, 5.6, 'wide'], A359: [67, 65, 6, 'wide'], A35K: [74, 65, 6, 'wide'],
  A388: [73, 80, 7, 'quad'],
  B737: [34, 34, 3.8, 'jet'], B738: [40, 36, 3.8, 'jet'], B739: [42, 36, 3.8, 'jet'],
  B38M: [40, 36, 3.8, 'jet'], B39M: [42, 36, 3.8, 'jet'],
  B744: [71, 64, 6.5, 'quad'], B748: [76, 68, 6.5, 'quad'],
  B763: [55, 48, 5, 'wide'], B772: [64, 61, 6.2, 'wide'],
  B773: [74, 61, 6.2, 'wide'], B77L: [64, 65, 6.2, 'wide'], B77W: [74, 65, 6.2, 'wide'],
  B788: [57, 60, 5.8, 'wide'], B789: [63, 60, 5.8, 'wide'], B78X: [68, 60, 5.8, 'wide'],
  E190: [36, 29, 3.1, 'jet'], E195: [39, 29, 3.1, 'jet'], E295: [41, 35, 3.1, 'jet'],
  F100: [36, 28, 3.3, 'rearJet'], F70: [31, 28, 3.3, 'rearJet'],
  DH8C: [26, 27, 2.7, 'prop'], DH8D: [33, 28, 2.7, 'prop'],
  AT72: [27, 27, 2.8, 'prop'], AT76: [27, 27, 2.8, 'prop'],
  BE20: [13, 17, 1.5, 'prop'], C208: [13, 16, 1.7, 'light'],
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

// The palette evokes each airline without using its logo.
const LIVERIES = {
  QFA: ['#f9f8ee', '#bb302d'], QLK: ['#f9f8ee', '#bb302d'],
  JST: ['#d6d9d5', '#e6772f'], VOZ: ['#fcfaf6', '#922455'],
  REX: ['#faf8ed', '#415c9a'], ANZ: ['#f2f1eb', '#253b3b'],
  SIA: ['#f9f5e7', '#364678'], UAE: ['#fcf7ed', '#b03c3b'],
  CPA: ['#e5f0e9', '#32756d'], CSN: ['#fcf9f1', '#4783b4'],
  CES: ['#f6f4eb', '#44629c'], CCA: ['#fbf8f0', '#b73238'],
  UAL: ['#f3f2e9', '#315a92'], JAL: ['#fbf9ee', '#b73835'],
  HAL: ['#f6f1f0', '#774e8b'], HVN: ['#90c2c7', '#20656c'],
  MAS: ['#fcf8f0', '#344d78'], THA: ['#fcf8ef', '#634b8f'],
};
const DEFAULT_LIVERY = ['#f6f1e5', '#566f79'];
const cache = new Map();

export function aircraftArtwork(aircraft) {
  const type = String(aircraft.type || '').toUpperCase();
  const airline = String(aircraft.flight || '').slice(0, 3).toUpperCase();
  const model = type === 'GND' ? GENERIC.C2 : (AIRFRAMES[type] ?? GENERIC[aircraft.category] ?? GENERIC.A3);
  const livery = LIVERIES[airline] ?? DEFAULT_LIVERY;
  const key = `${model.join('/')}/${livery.join('/')}`;
  if (!cache.has(key)) {
    cache.set(key, {
      url: drawAircraft(model, livery),
      metres: Math.max(model[0], model[1]),
      family: model[3],
    });
  }
  return cache.get(key);
}

function drawAircraft([length, span, width, family], [paint, accent]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const modelScale = 239 / Math.max(length, span);
  ctx.translate(128, 128);
  ctx.scale(modelScale, modelScale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  function shape(color, path, edge = '#394b4a', lineWidth = 0.22) {
    ctx.beginPath();
    path();
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function polygon(points, color, edge, lineWidth) {
    shape(color, () => {
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
    }, edge, lineWidth);
  }

  function ellipse(x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(ax, ay, bx, by, color, weight) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }

  const nose = -length / 2;
  const tail = length / 2;
  const body = width / 2;
  if (family === 'vehicle') {
    shape('#e8dfac', () => ctx.roundRect(-body, nose, width, length, 0.38), '#364747', 0.10);
    shape('#50686c', () => ctx.roundRect(-body * 0.82, nose + 0.75, width * 0.82, 0.8, 0.16), null);
    line(-body * 0.86, 0.4, body * 0.86, 0.4, '#d28638', 0.28);
    ellipse(0, 0, 0.2, 0.23, '#e8a227');
    return canvas.toDataURL();
  }
  const propeller = family === 'prop' || family === 'light';
  const tapered = propeller ? 0.06 : 0.19;
  const wingRoot = -length * (propeller ? 0.18 : 0.12);
  const wingTip = wingRoot + length * tapered;
  const metal = ctx.createLinearGradient(0, wingRoot, 0, length * 0.16);
  metal.addColorStop(0, '#e7ebe6');
  metal.addColorStop(0.55, '#b7c3c3');
  metal.addColorStop(1, '#748588');

  if (family !== 'heli') {
    for (const side of [-1, 1]) {
      const tip = side * span / 2;
      const root = side * body * 0.61;
      polygon([[root, tail - length * 0.18], [side * span * 0.2, tail - length * 0.09],
        [side * span * 0.2, tail - length * 0.045], [root, tail - length * 0.06]], metal);
      polygon([[root, wingRoot], [tip * 0.97, wingTip], [tip, wingTip + length * 0.027],
        [tip * 0.36, length * (propeller ? 0.025 : 0.14)], [root, length * 0.16]], metal);
      line(tip * 0.25, length * 0.10, tip * 0.90, wingTip + length * 0.03, '#758685', 0.18);
      line(tip * 0.65, wingTip + length * 0.006, tip * 0.9, wingTip + length * 0.019, '#e7e9dd', 0.13);
      polygon([[tip * 0.93, wingTip + length * 0.004], [tip * 0.98, wingTip - length * 0.039],
        [tip, wingTip + length * 0.021]], accent, null);
      ellipse(tip * 0.985, wingTip + length * 0.012, width * 0.11, width * 0.13, side < 0 ? '#e55342' : '#48a77a');

      const engine = (across, front, diameter, engineLength) => {
        const x = side * across, r = diameter / 2;
        const cowling = ctx.createLinearGradient(x - r, 0, x + r, 0);
        cowling.addColorStop(0, '#647479');
        cowling.addColorStop(0.26, '#e3e9e4');
        cowling.addColorStop(0.65, paint);
        cowling.addColorStop(1, accent);
        shape(cowling, () => ctx.roundRect(x - r, front, diameter, engineLength, [r, r, r * 0.58, r * 0.58]), '#3e5052');
        ellipse(x, front + r * 0.54, r * 0.8, r * 0.38, '#273b42');
        ellipse(x, front + r * 0.49, r * 0.30, r * 0.17, '#829493');
        line(x - r * 0.75, front + engineLength * 0.76, x + r * 0.75, front + engineLength * 0.76, '#506468', 0.14);
      };

      if (family === 'rearJet') engine(body * 1.38, length * 0.25, width * 0.54, length * 0.15);
      else if (family === 'prop') {
        const x = side * span * 0.21;
        engine(span * 0.21, wingRoot - length * 0.075, width * 0.61, length * 0.22);
        const prop = wingRoot - length * 0.08;
        ellipse(x, prop, width * 0.85, width * 0.53, '#334b5a4d');
        line(x - width * 0.78, prop, x + width * 0.78, prop, '#364b52', width * 0.14);
        ellipse(x, prop, width * 0.18, width * 0.14, '#e4e7db');
      } else if (family !== 'light') {
        engine(span * 0.20, wingRoot - length * 0.048, width * 0.62, length * 0.17);
        if (family === 'quad') engine(span * 0.35, wingRoot + length * 0.03, width * 0.58, length * 0.15);
      }
    }
  }

  const fuselage = ctx.createLinearGradient(-body, 0, body, 0);
  fuselage.addColorStop(0, '#758783');
  fuselage.addColorStop(0.23, paint);
  fuselage.addColorStop(0.54, '#fffef6');
  fuselage.addColorStop(0.73, paint);
  fuselage.addColorStop(1, '#778789');
  shape(fuselage, () => {
    ctx.moveTo(0, nose);
    ctx.bezierCurveTo(body * 0.92, nose + length * 0.015, body, nose + length * 0.10, body, nose + length * 0.18);
    ctx.lineTo(body, tail - length * (family === 'heli' ? 0.46 : 0.20));
    ctx.quadraticCurveTo(body * 0.79, tail - length * 0.095, body * 0.26, tail - length * 0.012);
    ctx.quadraticCurveTo(0, tail + length * 0.016, -body * 0.26, tail - length * 0.012);
    ctx.quadraticCurveTo(-body * 0.79, tail - length * 0.095, -body, tail - length * (family === 'heli' ? 0.46 : 0.20));
    ctx.lineTo(-body, nose + length * 0.18);
    ctx.bezierCurveTo(-body, nose + length * 0.10, -body * 0.92, nose + length * 0.015, 0, nose);
  });

  const windscreen = nose + length * 0.082;
  polygon([[-body * 0.68, windscreen + length * 0.016], [-body * 0.33, windscreen],
    [body * 0.33, windscreen], [body * 0.68, windscreen + length * 0.016],
    [body * 0.56, windscreen + length * 0.031], [0, windscreen + length * 0.020],
    [-body * 0.56, windscreen + length * 0.031]], '#233a47', null);
  line(0, windscreen, 0, windscreen + length * 0.019, '#9eb0b0', width * 0.065);

  for (const side of [-1, 1]) {
    const x = body * 0.73 * side;
    line(x, nose + length * 0.19, x, tail - length * 0.26, accent, width * 0.11);
    for (let y = nose + length * 0.19; y < tail - length * 0.26; y += Math.max(length / 32, 0.55)) {
      ellipse(x - side * width * 0.12, y, width * 0.053, width * 0.075, '#35484f');
    }
    for (const y of [nose + length * 0.16, tail - length * 0.24]) {
      line(x * 0.78, y, x, y, '#576b67', width * 0.10);
    }
  }

  polygon([[-body * 0.30, tail - length * 0.20], [body * 0.13, tail - length * 0.18],
    [body * 0.68, tail - length * 0.075], [body * 0.28, tail - length * 0.02],
    [-body * 0.23, tail - length * 0.03]], accent, '#4a5b59', 0.17);
  line(-body * 0.13, tail - length * 0.17, body * 0.11, tail - length * 0.05, '#f4eee0', width * 0.082);

  if (family === 'heli') {
    ellipse(0, -length * 0.10, span * 0.45, span * 0.43, '#75918c30');
    line(-span * 0.43, -length * 0.19, span * 0.43, -length * 0.03, '#3d565b', width * 0.10);
    line(-span * 0.12, -length * 0.46, span * 0.12, length * 0.29, '#536964', width * 0.08);
    ellipse(0, -length * 0.10, width * 0.23, width * 0.23, accent);
  }
  return canvas.toDataURL();
}
