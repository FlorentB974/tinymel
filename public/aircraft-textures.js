// The atlas wraps once around the fuselage. U runs from nose to tail; V starts
// under the belly, passes over the crown, and returns to the belly seam.
const WIDTH = 768;
const HEIGHT = 256;
const SIDE_HEIGHT = HEIGHT / 2;
const PREVIEW_WIDTH = 128;
const PREVIEW_HEIGHT = 64;
const overviews = new WeakMap();
const details = new Map();
const DETAIL_LIMIT = 40;

function polygon(ctx, color, points) {
  if (!color) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function band(ctx, color, top, height) {
  if (!color) return;
  ctx.fillStyle = color;
  ctx.fillRect(0, top, 1, height);
}

function paintSide(ctx, paint) {
  band(ctx, paint.mark === 'jetstarDreamliner' ? '#b8c2c7' : paint.belly ?? '#ced5d7', .75, .25);
  const accent = paint.accent ?? paint.tail;
  switch (paint.scheme) {
    case 'qantas':
      polygon(ctx, paint.accent2 ?? '#abb5ba', [[.75, 0], [1, 0], [1, .79], [.93, .79]]);
      polygon(ctx, paint.rear ?? accent, [[.79, 0], [1, 0], [1, .81], [.96, .81]]);
      break;
    case 'jetstar':
      polygon(ctx, '#b3bdc1', [[0, .07], [.66, .11], [1, .33], [1, .55], [0, .50]]);
      if (paint.mark === 'jetstarDreamliner') {
        polygon(ctx, paint.belly, [[.31, 1], [.39, .76], [.70, .70], [.84, 1]]);
      } else {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(.42, 1);
        ctx.bezierCurveTo(.62, .93, .74, .69, .81, .36);
        ctx.lineTo(.87, 0);
        ctx.lineTo(1, 0);
        ctx.lineTo(1, 1);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'virgin':
      // The red chevron follows the foot of the fin before tapering aft.
      polygon(ctx, accent, [[.78, 0], [1, 0], [1, .48], [.98, .45], [.91, .14]]);
      break;
    case 'singapore':
      band(ctx, paint.stripe[1], .51, .045);
      band(ctx, paint.stripe[0], .555, .126);
      band(ctx, paint.stripe[1], .681, .027);
      break;
    case 'cathay':
      band(ctx, paint.accent2 ?? '#bdcfcc', .52, .23);
      polygon(ctx, accent, [[.91, 0], [1, 0], [1, .43], [.965, .31]]);
      break;
    case 'airNewZealand':
      polygon(ctx, paint.rear ?? accent, [[.61, 0], [1, 0], [1, 1], [.78, 1], [.72, .60]]);
      break;
    case 'allBlack':
      band(ctx, paint.body, 0, 1);
      break;
    case 'etihad':
      polygon(ctx, '#e3cda0', [[.69, 0], [1, 0], [1, .66], [.88, .59]]);
      polygon(ctx, '#a3814e', [[.82, 0], [.95, 0], [.89, .59], [.79, .35]]);
      polygon(ctx, '#c4aa76', [[.95, 0], [1, .14], [.95, .45], [.89, .59]]);
      polygon(ctx, '#ae956d', [[.95, .45], [1, .34], [1, .66], [.89, .59]]);
      break;
    case 'qatar':
      band(ctx, paint.belly ?? '#b6bfc4', .60, .4);
      break;
    case 'emirates':
      if (paint.mark === 'uaeFlag') {
        polygon(ctx, '#d92027', [[.49, 0], [.62, 0], [.73, 1], [.53, 1]]);
        polygon(ctx, '#00834a', [[.61, 0], [.82, .25], [1, .03], [1, .31], [.81, .48], [.64, .31]]);
        polygon(ctx, '#f7f7f2', [[.64, .31], [.81, .48], [1, .31], [1, .56], [.84, .67], [.69, .66]]);
        polygon(ctx, '#222629', [[.69, .66], [.84, .67], [1, .56], [1, .82], [.90, .92], [.73, 1]]);
      }
      break;
    default:
      if (paint.rear) polygon(ctx, paint.rear, [[.79, 0], [1, 0], [1, .80], [.93, .66]]);
      if (paint.stripe) {
        band(ctx, paint.stripe[0], .48, .14);
        band(ctx, paint.stripe[1], .62, .05);
      }
  }
}

function label(ctx, side, text, x, y, color, size, maxWidth) {
  if (!text) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(-side / WIDTH, 1 / SIDE_HEIGHT);
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0, maxWidth * WIDTH);
  ctx.restore();
}

function star(ctx, x, y, color) {
  polygon(ctx, color, Array.from({ length: 10 }, (_, i) => {
    const angle = i * Math.PI / 5 - Math.PI / 2;
    const size = i % 2 ? .43 : 1;
    return [x + .034 * Math.cos(angle) * size, y + .17 * Math.sin(angle) * size];
  }));
}

function fern(ctx, color) {
  // The two rows of leaflets follow the taper of the painted silver fern.
  ctx.strokeStyle = color;
  ctx.lineWidth = .006;
  ctx.beginPath();
  ctx.moveTo(.78, .72);
  ctx.quadraticCurveTo(.71, .54, .56, .25);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const t = i / 12;
    const x = .78 - .22 * t;
    const y = .72 - .47 * t;
    const reach = (1 - t) * .085;
    polygon(ctx, color, [[x, y], [x + reach * .13, y - reach * 2.6], [x + reach, y - reach * 2], [x + reach * .15, y + .023]]);
    polygon(ctx, color, [[x, y], [x - reach, y + reach * .16], [x - reach * .49, y + reach * 1.05], [x + .009, y + .025]]);
  }
}

function paintCabin(ctx, { length, family, doubleDeck, cockpit, paint }, side, theme) {
  const windscreen = '#293c45';
  if (cockpit === 'mask') {
    polygon(ctx, '#172830', [[.04, .01], [.067, .01], [.077, .21], [.124, .33], [.129, .452], [.054, .465], [.037, .32]]);
  }
  const rowShift = doubleDeck ? .09 : 0;
  const noseShift = cockpit === 'dreamliner' ? .011 : 0;
  const glass = (color, points) => polygon(ctx, color, points.map(([x, y]) => [x + noseShift, y + rowShift]));
  glass(windscreen, [[.031, .16], [.056, .16], [.078, .34], [.075, .426], [.045, .418]]);
  glass('#364d57', [[.080, .331], [.100, .349], [.118, .405], [.083, .424]]);
  glass('#698089', [[.041, .184], [.051, .184], [.069, .351], [.064, .383]]);

  if (!theme) return;

  if (family !== 'light') {
    const count = Math.round(length * .64);
    const windowRows = doubleDeck ? [[.168, .812, .52, count], [.169, .757, .305, count - 6]] : [[.155, .827, .507, count]];
    for (const [start, end, y, windows] of windowRows) {
      ctx.fillStyle = theme === 'night' ? '#ffe1a5' : theme === 'dusk' ? '#d6b87e' : '#51616a';
      for (let i = 0; i < windows; i++) {
        const x = start + (end - start) * i / windows;
        ctx.fillRect(x, y, length > 50 ? .006 : .008, .031);
      }
      ctx.strokeStyle = '#5e74758c';
      ctx.lineWidth = .0016;
      for (const x of length > 55 ? [.133, .327, .549, .806] : [.132, .487, .816]) {
        ctx.strokeRect(x, y - .038, .012, .115);
      }
    }
  }

  const ink = paint.ink ?? '#293a44';
  const titleY = .5 - (paint.titleHeight ?? .12);
  label(ctx, side, paint.wordmark ?? paint.title, paint.titleAt ?? .275, titleY, ink,
    paint.scheme === 'emirates' ? 43 : 31, paint.titleSize ?? .24);
  label(ctx, side, paint.subtitle, paint.titleAt ?? .275, titleY + .105, ink, 11, .21);
  if (paint.scheme === 'jetstar') star(ctx, (paint.titleAt ?? .275) + .135, titleY, paint.accent ?? paint.tail);
  if (paint.scheme === 'airNewZealand' || paint.scheme === 'allBlack') fern(ctx, '#dce4e3');
  label(ctx, side, paint.registration, .776, .645, paint.regInk ?? ink, 12, .095);
}

function shadeBody(ctx, width, height, theme) {
  if (theme === 'dusk') {
    ctx.fillStyle = '#3e3a6724';
    ctx.fillRect(0, 0, width, height);
  } else if (theme === 'night') {
    ctx.fillStyle = '#19274368';
    ctx.fillRect(0, 0, width, height);
  }

  // A single soft roll under the belly gives volume without thin shaded
  // stripes between the projected sections of the miniature.
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, '#38516145');
  shade.addColorStop(.17, '#38516126');
  shade.addColorStop(.32, '#37505b07');
  shade.addColorStop(.5, '#fffae809');
  shade.addColorStop(.68, '#37505b07');
  shade.addColorStop(.83, '#38516126');
  shade.addColorStop(1, '#38516145');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
}

function makeTexture({ paint, ...shape }, theme) {
  const detail = Boolean(theme);
  const canvas = document.createElement('canvas');
  canvas.width = detail ? WIDTH : PREVIEW_WIDTH;
  canvas.height = detail ? HEIGHT : PREVIEW_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: !detail });
  const sideHeight = canvas.height / 2;
  ctx.fillStyle = paint.body ?? '#f7f8f3';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  function onBothSides(draw) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(0, sideHeight);
      ctx.scale(canvas.width, -side * sideHeight);
      draw(ctx, side);
      ctx.restore();
    }
  }

  onBothSides((surface) => paintSide(surface, paint));
  shadeBody(ctx, canvas.width, canvas.height, theme);
  onBothSides((surface, side) => paintCabin(surface, { ...shape, paint }, side, theme));
  if (!detail) return ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  const bellyTitle = { qantas: 'QANTAS', emirates: 'Emirates' }[paint.scheme];
  if (bellyTitle) {
    ctx.fillStyle = paint.scheme === 'emirates' ? '#c5202b' : '#30353a';
    ctx.font = '700 43px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bellyTitle, WIDTH * .39, 0, WIDTH * .26);
    ctx.fillText(bellyTitle, WIDTH * .39, HEIGHT, WIDTH * .26);
  }

  return canvas;
}

export function fuselageTexture(skin, theme) {
  if (!overviews.has(skin)) overviews.set(skin, makeTexture(skin, null));
  const overview = overviews.get(skin);
  if (!theme) return { overview };

  let detail = details.get(skin);
  if (detail?.theme !== theme) {
    detail = { theme, canvas: makeTexture(skin, theme), patterns: new WeakMap() };
  }
  details.delete(skin);
  details.set(skin, detail);
  if (details.size > DETAIL_LIMIT) details.delete(details.keys().next().value);
  return { overview, detail };
}

export function fuselageColor(texture, [u0, u1, v0, v1]) {
  const x = Math.floor((u0 + u1) * .5 * (PREVIEW_WIDTH - 1));
  const y = Math.floor((v0 + v1) * .5 * (PREVIEW_HEIGHT - 1));
  const pixel = (x + y * PREVIEW_WIDTH) * 4;
  return [texture.overview[pixel], texture.overview[pixel + 1], texture.overview[pixel + 2]];
}

// Map each triangular half of the curved cell without an image clone per face.
export function paintFuselageFace(ctx, texture, [u0, u1, v0, v1], points, seamWidth) {
  const { canvas, patterns } = texture.detail;
  let pattern = patterns.get(ctx);
  if (!pattern) {
    pattern = ctx.createPattern(canvas, 'no-repeat');
    if (!pattern) return;
    patterns.set(ctx, pattern);
  }
  const u = u0 * WIDTH, v = v0 * HEIGHT;
  const w = (u1 - u0) * WIDTH, h = (v1 - v0) * HEIGHT;
  const [topLeft, topRight, bottomRight, bottomLeft] = points;
  for (const [left, right, down, triangle] of [
    [topLeft, topRight, bottomLeft, [topLeft, topRight, bottomLeft]],
    [bottomRight, bottomLeft, topRight, [bottomRight, bottomLeft, topRight]],
  ]) {
    const reverse = left === bottomRight;
    const k = reverse ? -1 : 1;
    const x = reverse ? u + w : u;
    const y = reverse ? v + h : v;
    const a = (right[0] - left[0]) / (w * k), b = (right[1] - left[1]) / (w * k);
    const c = (down[0] - left[0]) / (h * k), d = (down[1] - left[1]) / (h * k);
    if (Math.abs(a * d - b * c) < 1e-8) continue;
    pattern.setTransform({ a, b, c, d, e: left[0] - a * x - c * y, f: left[1] - b * x - d * y });
    ctx.fillStyle = ctx.strokeStyle = pattern;
    ctx.beginPath();
    ctx.moveTo(...triangle[0]);
    ctx.lineTo(...triangle[1]);
    ctx.lineTo(...triangle[2]);
    ctx.closePath();
    ctx.fill();
    if (seamWidth > 0) {
      // Give adjacent texture triangles a subpixel overlap so coverage at a
      // shared antialiased edge never reveals the solid-color backing.
      ctx.lineWidth = seamWidth;
      ctx.stroke();
    }
  }
}
