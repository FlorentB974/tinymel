const WIDTH = 288;
const HEIGHT = 136;
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a, b, amount) => a + (b - a) * amount;
const smooth = (value) => value * value * (3 - 2 * value);

// Broad volumes give each cloud bank a distinct profile before the fine vapour is added.
const VOLUMES = [
  [[.19, .65, .14, .17], [.34, .59, .19, .22], [.48, .45, .18, .33], [.63, .55, .23, .25], [.82, .66, .15, .15]],
  [[.17, .69, .13, .14], [.29, .55, .17, .24], [.45, .52, .22, .30], [.59, .61, .21, .22], [.76, .64, .17, .16], [.86, .73, .10, .10]],
  [[.16, .62, .13, .15], [.32, .56, .21, .30], [.47, .65, .20, .17], [.62, .57, .22, .25], [.78, .49, .17, .23], [.87, .63, .11, .14]],
  [[.13, .67, .11, .13], [.29, .57, .19, .24], [.44, .51, .22, .30], [.60, .58, .22, .25], [.74, .60, .18, .19], [.88, .67, .10, .14]],
];

const BANKS = [
  [.76, .00, 1.17, -.07, 0, 1], [.005, .73, .94, -.37, 1, .84],
  [.985, .38, 1.18, .37, 2, 1], [.25, 1.01, 1.27, -.12, 3, .9],
  [.40, -.028, 1.58, -.08, 1, .85], [-.018, .31, 1.20, -.47, 2, 1],
  [.72, 1.02, 1.50, .12, 0, .9], [1.008, .81, 1.23, .46, 3, .94],
  [.085, -.029, 1.22, .18, 3, .78], [.46, 1.055, 1.26, -.10, 2, 1],
];
const BANK_COUNTS = [0, 2, 4, 7, BANKS.length];

function hash(x, y, seed) {
  const value = Math.imul(x + 113 * seed, 374761393) ^ Math.imul(y, 668265263);
  return ((Math.imul(value ^ (value >>> 13), 1274126177) >>> 0) / 4294967296);
}

function noise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  return mix(mix(hash(ix, iy, seed), hash(ix + 1, iy, seed), fx),
    mix(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), fx), fy) - .5;
}

function densityField(volumes, seed) {
  const density = new Float32Array(WIDTH * HEIGHT);
  for (let j = 0; j < HEIGHT; j++) {
    for (let i = 0; i < WIDTH; i++) {
      const x = i / WIDTH;
      const y = j / HEIGHT;
      const cell = noise(x * 13, y * 8, seed);
      const texture = noise(x * 22, y * 13, seed + 1) * .25 + noise(x * 46, y * 26, seed + 2) * .11;
      const u = x + cell * .074 + texture * .035;
      const v = y + cell * .12 + texture * .085;
      let peak = 0;
      let sum = 0;
      for (const [cx, cy, rx, ry] of volumes) {
        const puff = Math.max(0, 1 - ((u - cx) / rx) ** 2 - ((v - cy) / ry) ** 2);
        peak = Math.max(peak, puff);
        sum += puff;
      }
      const body = peak + (sum - peak) * .24;
      density[j * WIDTH + i] = Math.max(0, body + (cell * .43 + texture) * Math.min(1, body * 7) - .026);
    }
  }
  return density;
}

function rgb(hex) {
  return [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
}

function cloudSprite(density, colours) {
  const [shadow, midtone, highlight] = colours.map(rgb);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(WIDTH, HEIGHT);
  for (let y = 5; y < HEIGHT - 5; y++) {
    for (let x = 8; x < WIDTH - 8; x++) {
      const i = y * WIDTH + x;
      const body = density[i];
      const fringe = (density[i - 8] + density[i + 8] + density[i - 5 * WIDTH] + density[i + 5 * WIDTH]) / 4;
      const opacity = Math.max(smooth(clamp(body / .43)), Math.min(.24, fringe * .42));
      if (opacity < .004) continue;
      const nx = (density[i - 2] - density[i + 2]) * 7.5;
      const ny = (density[i - 2 * WIDTH] - density[i + 2 * WIDTH]) * 5;
      const diffuse = (.71 - nx * .37 - ny * .63) / Math.hypot(nx, ny, 1);
      const upperLight = .53 - y / HEIGHT;
      const turning = clamp(.15 + diffuse * .63 + upperLight * 1.22 + .1 * body);
      const scattered = clamp(turning + (1 - clamp(body * 3.4)) * .23);
      const lower = scattered < .53 ? shadow : midtone;
      const upper = scattered < .53 ? midtone : highlight;
      const light = scattered < .53 ? scattered / .53 : (scattered - .53) / .47;
      const pixel = i * 4;
      for (let channel = 0; channel < 3; channel++) image.data[pixel + channel] = mix(lower[channel], upper[channel], light);
      image.data[pixel + 3] = opacity * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function createCloudRenderer() {
  let volumes;
  const sprites = new Map();
  return (ctx, width, height, seconds, { cover, lowCloud, wind }, colours) => {
    if (!sprites.has(colours)) {
      volumes ??= VOLUMES.map((volume, i) => densityField(volume, i + 1));
      sprites.set(colours, volumes.map((volume) => cloudSprite(volume, colours)));
    }
    const atlas = sprites.get(colours);
    const span = clamp(Math.min(width * .37, height * .72), 134, 405) * (1 + lowCloud * .16);
    const drift = clamp(5 + (wind.speed ?? 0) * .68 + wind.gust * .24, 5, 33);
    for (let i = 0; i < BANK_COUNTS[cover]; i++) {
      const [x, y, scale, angle, form, weight] = BANKS[i];
      const sprite = atlas[form];
      const direction = wind.direction ?? .9;
      const shift = drift * Math.sin(seconds * (.067 + weight * .035) + i * .58);
      const widthPx = span * scale;
      const heightPx = widthPx * (.44 + .05 * lowCloud);
      ctx.save();
      ctx.globalAlpha = weight * (.87 + .09 * lowCloud);
      ctx.translate(x * width + Math.sin(direction) * shift, y * height - Math.cos(direction) * shift);
      ctx.rotate(angle);
      ctx.drawImage(sprite, -widthPx / 2, -heightPx * .58, widthPx, heightPx);
      ctx.restore();
    }
  };
}
