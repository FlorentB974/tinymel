const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const wrap = (value, period) => value - Math.floor(value / period) * period;
const mix = (a, b, amount) => a + (b - a) * amount;

const LAMPS = {
  apron: { haze: '244, 167, 91', drop: '#ffe4b7', metres: 225, strength: .91 },
  runway: { haze: '136, 202, 242', drop: '#c5ecff', metres: 143, strength: .76 },
};
const DISTANCES = [
  { rate: .64, length: 8, width: .55, opacity: .33 },
  { rate: 1, length: 15, width: .82, opacity: .50 },
  { rate: 1.46, length: 26, width: 1.08, opacity: .66 },
];

function random(index, salt) {
  return wrap(Math.sin((index + 1) * 25.63 + salt * 17.71) * 43758.54, 1);
}

const DROPS = Array.from({ length: 440 }, (_, i) => [random(i, 1), random(i, 2), random(i, 3), random(i, 4)]);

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

function rainPaths() {
  return { trails: new Path2D(), bodies: new Path2D(), glints: new Path2D() };
}

function drawRain(ctx, width, height, time, { level, wind }, palette, lights) {
  const direction = wind.variable ? Math.sin(time * .48) * .9 : Math.sin(wind.direction ?? 0);
  const directionStrength = direction * clamp(((wind.speed ?? 0) + wind.gust * .33) / 35, 0, 1);
  const lean = directionStrength * .65;
  const crosswind = Math.min(wind.gust / 24, 1) * .13;
  const count = Math.round(clamp(width * height / 5400, 28, 109) * [0, .80, 2.10, 3.98][level]);
  const travel = time * (235 + level * 68);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [layer, depth] of DISTANCES.entries()) {
    const paths = { ambient: rainPaths(), apron: rainPaths(), runway: rainPaths() };
    for (let i = layer; i < count; i += DISTANCES.length) {
      const [x, y, grain, phase] = DROPS[i];
      const advance = travel * depth.rate * (.73 + grain * .63);
      const sway = Math.sin(time * 1.08 + phase * TAU);
      const tilt = lean + crosswind * sway;
      const swayOffset = crosswind * (235 + level * 68) * (Math.cos(phase * TAU) - Math.cos(time * 1.08 + phase * TAU));
      const px = wrap(x * (width + 80) + lean * advance + swayOffset * depth.rate, width + 80) - 40;
      const py = wrap(y * (height + 90) + advance, height + 90) - 45;
      // Shifting curtains leave some areas with only fine rain between the gusts.
      const shower = Math.sin(px * .014 + py * .004 - time * .82)
        + Math.sin(px * .006 - py * .013 + time * .66);
      if (phase < .12 && shower < -.45) continue;
      const length = depth.length * (.51 + grain * .85 + level * .12);
      const dx = tilt * length;
      const { trails, bodies, glints } = paths[rainLightAt(px, py, lights, palette.illumination)];
      trails.moveTo(px, py);
      trails.lineTo(px + dx, py + length);
      if (shower > -.8 || phase > .56) {
        bodies.moveTo(px + dx * .32, py + length * .32);
        bodies.lineTo(px + dx * .95, py + length * .95);
      }
      if (layer > 0 && grain > .58 && (shower > .10 || phase > .71)) {
        glints.moveTo(px + dx * .73, py + length * .73);
        glints.lineTo(px + dx, py + length);
      }
    }
    for (const [colour, { trails, bodies, glints }] of Object.entries(paths)) {
      const lit = colour !== 'ambient';
      const highlight = lit ? LAMPS[colour].drop : palette.light;
      ctx.globalAlpha = depth.opacity * (lit ? .19 : .24);
      ctx.lineWidth = depth.width * (lit ? 4.2 : 2.5);
      ctx.strokeStyle = lit ? highlight : palette.rainShadow;
      ctx.stroke(trails);
      ctx.globalAlpha = depth.opacity * (lit ? .62 : .34);
      ctx.strokeStyle = highlight;
      ctx.lineWidth = depth.width * 1.18;
      ctx.stroke(trails);
      ctx.globalAlpha = clamp(depth.opacity * (lit ? 1.14 : .77), 0, .92);
      ctx.lineWidth = depth.width * .93;
      ctx.stroke(bodies);
      ctx.globalAlpha = lit ? .86 : .63;
      ctx.lineWidth = depth.width * .68;
      ctx.stroke(glints);
    }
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
