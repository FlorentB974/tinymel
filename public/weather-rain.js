const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const wrap = (value, period) => value - Math.floor(value / period) * period;
const mix = (a, b, amount) => a + (b - a) * amount;

const LAMPS = {
  apron: { haze: '244, 167, 91', drop: '#ffe4b7', metres: 225, strength: .91 },
  runway: { haze: '136, 202, 242', drop: '#c5ecff', metres: 143, strength: .76 },
};
const DISTANCES = [
  { rate: .67, length: 7, width: .46, opacity: .30 },
  { rate: 1, length: 13, width: .70, opacity: .49 },
  { rate: 1.4, length: 23, width: .98, opacity: .65 },
];

function random(index, salt) {
  return wrap(Math.sin((index + 1) * 25.63 + salt * 17.71) * 43758.54, 1);
}

const DROPS = Array.from({ length: 440 }, (_, i) => [random(i, 1), random(i, 2), random(i, 3)]);

export function rainLightLocations(airport, scene) {
  const terminals = scene.terminals.filter(([ref]) => ref).map(([, , ring]) => {
    const total = ring.reduce(([lat, lon], [y, x]) => [lat + y, lon + x], [0, 0]);
    return { latLng: total.map((value) => value / ring.length), type: 'apron' };
  });
  const thresholds = airport.runways.flatMap(({ line }) => {
    const first = line[0];
    const last = line.at(-1);
    return [.07, .93].map((fraction) => ({
      latLng: [mix(first[0], last[0], fraction), mix(first[1], last[1], fraction)], type: 'runway',
    }));
  });
  return terminals.concat(thresholds);
}

export function projectRainLights(map, locations, scale, width, height) {
  return locations.map(({ latLng, type }) => {
    const { x, y } = map.latLngToContainerPoint(latLng);
    const radius = clamp(scale * LAMPS[type].metres, 46, 235);
    return { x, y, radius, type };
  }).filter(({ x, y, radius }) => x + radius > 0 && x - radius < width && y + radius > 0 && y - radius < height);
}

function haloSprite({ haze }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(80, 82, 0, 80, 80, 78);
  glow.addColorStop(0, `rgba(${haze}, .55)`);
  glow.addColorStop(.2, `rgba(${haze}, .31)`);
  glow.addColorStop(.60, `rgba(${haze}, .088)`);
  glow.addColorStop(1, `rgba(${haze}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 160, 160);
  return canvas;
}

function rainLightAt(x, y, lights, illumination) {
  let colour = 'ambient';
  let strength = .16;
  for (const light of lights) {
    const d2 = ((x - light.x) / light.radius) ** 2 + ((y - light.y) / (light.radius * .72)) ** 2;
    const exposure = (1 - d2) * LAMPS[light.type].strength * illumination;
    if (exposure > strength) {
      colour = light.type;
      strength = exposure;
    }
  }
  return colour;
}

function drawRain(ctx, width, height, time, { level, wind }, palette, lights) {
  const speed = (wind.speed ?? 0) + wind.gust * (.28 + .14 * Math.sin(time * 1.13));
  const direction = wind.variable ? Math.sin(time * .48) * .9 : Math.sin(wind.direction ?? 0);
  const tilt = direction * clamp(speed / 35, 0, 1) * .66;
  const count = Math.round(clamp(width * height / 5600, 28, 109) * [0, .78, 1.92, 3.90][level]);
  const travel = time * (235 + level * 64);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [layer, depth] of DISTANCES.entries()) {
    const paths = { ambient: new Path2D(), apron: new Path2D(), runway: new Path2D() };
    const tips = new Path2D();
    for (let i = layer; i < count; i += DISTANCES.length) {
      const [x, y, grain] = DROPS[i];
      const advance = travel * depth.rate * (.73 + grain * .56);
      const px = wrap(x * (width + 80) + tilt * advance, width + 80) - 40;
      const py = wrap(y * (height + 90) + advance, height + 90) - 45;
      const length = depth.length * (.58 + grain * .75 + level * .10);
      const colour = rainLightAt(px, py, lights, palette.illumination);
      paths[colour].moveTo(px, py);
      paths[colour].lineTo(px + tilt * length, py + length);
      if (layer === 2 && grain > .78) {
        tips.moveTo(px + tilt * length * .78, py + length * .78);
        tips.lineTo(px + tilt * length, py + length);
      }
    }
    for (const [colour, path] of Object.entries(paths)) {
      const lit = colour !== 'ambient';
      ctx.globalAlpha = depth.opacity * (lit ? .24 : .40);
      ctx.lineWidth = depth.width * (lit ? 3.4 : 2.5);
      ctx.strokeStyle = lit ? LAMPS[colour].drop : palette.rainShadow;
      ctx.stroke(path);
      ctx.globalAlpha = clamp(depth.opacity * (lit ? 1.58 : 1), 0, .96);
      ctx.strokeStyle = lit ? LAMPS[colour].drop : palette.light;
      ctx.lineWidth = depth.width * (lit ? 1.3 : 1);
      ctx.stroke(path);
    }
    ctx.globalAlpha = .72;
    ctx.strokeStyle = palette.light;
    ctx.lineWidth = 1.08;
    ctx.stroke(tips);
  }
  ctx.restore();
}

function drawIce(ctx, width, height, time, { kind, level, wind }, palette) {
  const snow = kind === 'snow';
  const tilt = Math.sin(wind.direction ?? 0) * clamp((wind.speed ?? 0) / 35, 0, 1) * .58;
  const count = Math.round(clamp(width * height / 6500, 22, 98) * [0, .52, 1.22, 2.5][level]);
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const [x, y, grain] = DROPS[i];
    const advance = time * (snow ? 37 : 210) * (.6 + grain * .67);
    const sway = snow ? Math.sin(time * 1.2 + grain * TAU) * 6 : 0;
    const px = wrap(x * (width + 60) + tilt * advance + sway, width + 60) - 30;
    const py = wrap(y * (height + 60) + advance, height + 60) - 30;
    const radius = .65 + grain * .8;
    ctx.moveTo(px + radius, py);
    ctx.arc(px, py, radius, 0, TAU);
  }
  ctx.fillStyle = `${palette.light}ba`;
  ctx.fill();
}

export function createPrecipitationRenderer() {
  const halos = new Map();
  return {
    glow(ctx, lights, level, palette) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const { x, y, radius, type } of lights) {
        if (!halos.has(type)) halos.set(type, haloSprite(LAMPS[type]));
        ctx.globalAlpha = palette.illumination * LAMPS[type].strength * (.61 + level * .13);
        ctx.drawImage(halos.get(type), x - radius, y - radius * .72, radius * 2, radius * 1.44);
      }
      ctx.restore();
    },
    draw(ctx, width, height, time, weather, palette, lights) {
      if (weather.kind === 'rain') drawRain(ctx, width, height, time, weather, palette, lights);
      else drawIce(ctx, width, height, time, weather, palette);
    },
  };
}
