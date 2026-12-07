import { miniatureHeading, pixelsPerMetre } from './airport-scene.js';
import { createCloudRenderer } from './weather-clouds.js';
import { createLightning, lightningPosition, paintLightning, scatterLightning } from './weather-lightning.js';
import { createRainLens } from './weather-lens.js';
import { createPrecipitationRenderer, projectRainLights, rainLightLocations } from './weather-rain.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const wrap = (value, size) => ((value % size) + size) % size;
const mix = (a, b, amount) => a + (b - a) * amount;

const COVERAGE = { FEW: 1, SCT: 2, BKN: 3, OVC: 4 };
const LEVELS = { light: 1, moderate: 2, heavy: 3 };
const AIR = {
  day: {
    haze: '209, 226, 224', light: '#f1fff9', rainShadow: '#294c60', illumination: .21,
    cloud: ['#8ca6b0', '#c6d7d7', '#fff9e8'], storm: ['#4f6a7c', '#8ca9b2', '#e1eae2'],
  },
  dusk: {
    haze: '159, 163, 186', light: '#d7ebf7', rainShadow: '#273c64', illumination: .84,
    cloud: ['#5a617b', '#a497a6', '#ffe0a8'], storm: ['#404e68', '#817586', '#f6cdb3'],
  },
  night: {
    haze: '98, 121, 155', light: '#cae6fb', rainShadow: '#234975', illumination: 1,
    cloud: ['#293f55', '#526c85', '#a8bfd2'], storm: ['#1b2d46', '#455d80', '#9fb7cd'],
  },
};

// Illustrated props in the runway verges, on the same ground plane as the scene.
const WINDSOCKS = [[-37.6596, 144.8257], [-37.6567, 144.8338], [-37.6822, 144.8381], [-37.6607, 144.8467]];

function samples(count) {
  const noise = (index, salt) => wrap(Math.sin(index * 25.63 + salt * 17.71) * 43758.54, 1);
  return Array.from({ length: count }, (_, i) => [noise(i, 1), noise(i, 2), noise(i, 3)]);
}

const DROPS = samples(250);

function sceneConditions(report) {
  const layers = report?.clouds ?? [];
  const cover = layers.reduce((amount, { cover }) => Math.max(amount, COVERAGE[cover] ?? 0), 0);
  const base = report?.cloudBaseFt;
  const lowCloud = Number.isFinite(base) ? clamp((7000 - base) / 6500, 0, 1) : 0;
  const visibility = report?.visibility?.metres;
  const obscured = layers.some(({ cover }) => cover === 'VV');
  const lowVisibility = Number.isFinite(visibility) ? clamp((8000 - visibility) / 8000, 0, 1) : 0;
  const rain = report?.precipitation;
  const thunder = rain?.thunder === true;
  const level = rain?.state === 'reported' ? LEVELS[rain.intensity] ?? 2 : 0;
  const kind = rain?.state === 'reported' ? rain.kind ?? 'unknown' : rain?.state ?? 'unknown';
  const speed = Number.isFinite(report?.windKt) ? Math.max(0, report.windKt) : null;
  const gust = Number.isFinite(report?.gustKt) ? Math.max(0, report.gustKt - (speed ?? 0)) : 0;
  const direction = Number.isFinite(report?.windDir) ? miniatureHeading(report.windDir + 180) * RAD : null;
  const wind = { speed, gust, direction, variable: report?.windDir === 'VRB' };
  const mist = Math.max(lowVisibility ** 1.4 * .76, obscured ? .48 : 0);
  const haze = Math.max(mist, cover * (.016 + lowCloud * .035));
  return { cover, lowCloud, mist, haze, kind, level, wind, thunder };
}

export function weatherPavement(report) {
  if (report?.precipitation?.state === 'none') return 'dry';
  if (report?.precipitation?.state !== 'reported') return 'unknown';
  const { kind } = report.precipitation;
  if (kind === 'rain') return 'wet';
  if (kind === 'snow') return 'snow';
  return 'unknown';
}

function makeMistSprite(palette) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (const [x, y, breadth, depth, opacity] of [[163, 58, 143, 37, .53], [309, 58, 137, 28, .43], [239, 78, 238, 27, .52]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, depth / breadth);
    const vapour = ctx.createRadialGradient(0, 0, 0, 0, 0, breadth);
    vapour.addColorStop(0, `rgba(${palette.haze}, ${opacity})`);
    vapour.addColorStop(.45, `rgba(${palette.haze}, ${opacity * .72})`);
    vapour.addColorStop(1, `rgba(${palette.haze}, 0)`);
    ctx.fillStyle = vapour;
    ctx.fillRect(-breadth, -breadth, breadth * 2, breadth * 2);
    ctx.restore();
  }
  return canvas;
}

function drawMist(ctx, width, height, seconds, { mist, wind }, sprite) {
  const windSpeed = Math.min((wind.speed ?? 0) / 15, 1);
  const direction = wind.direction ?? Math.PI / 2;
  const drift = (16 + windSpeed * 36) * Math.sin(seconds * .14);
  ctx.save();
  for (const [x, y, span, angle, weight] of [[.18, .32, .89, -.22, 1], [.82, .54, .71, -.26, .62], [.34, .86, 1.06, -.15, .8]]) {
    const breadth = width * span;
    const depth = Math.min(breadth * .24, height * .26);
    ctx.save();
    ctx.translate(x * width + Math.sin(direction) * drift * weight, y * height - Math.cos(direction) * drift * weight);
    ctx.rotate(angle);
    ctx.globalAlpha = Math.min(1, mist * weight * 1.65);
    ctx.drawImage(sprite, -breadth / 2, -depth / 2, breadth, depth);
    ctx.restore();
  }
  ctx.restore();
}

function pavedRainLocations(airport, scene) {
  const runways = airport.runways.flatMap(({ line }) => {
    const [startLat, startLon] = line[0];
    const [endLat, endLon] = line.at(-1);
    const angle = Math.atan2((endLon - startLon) * .79, endLat - startLat);
    return DROPS.slice(0, 42).map(([step, side, phase]) => {
      const offset = (side - .5) * .00025;
      return [mix(startLat, endLat, step) - Math.sin(angle) * offset,
        mix(startLon, endLon, step) + Math.cos(angle) * offset / .79, phase];
    });
  });
  const stands = scene.stands.filter((_, i) => i % 3 === 0)
    .map((stand, i) => [...stand.at(-2), DROPS[i % DROPS.length][2]]);
  return runways.concat(stands);
}

function drawRainImpacts(ctx, time, locations, scale, level, palette) {
  for (const { x, y, phase } of locations) {
    const life = wrap(time * (1.4 + level * .24) + phase * 11, 1);
    if (life > .44) continue;
    const strength = 1 - life / .44;
    const radius = (.85 + life * 8) * Math.min(2.1, scale * 2.25);
    ctx.globalAlpha = strength * .67;
    ctx.strokeStyle = palette.light;
    ctx.lineWidth = .55;
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * .35, -.1, 0, TAU);
    ctx.stroke();
    if (life < .15) {
      ctx.beginPath();
      ctx.moveTo(x - .8, y);
      ctx.lineTo(x, y - 2 * strength);
      ctx.lineTo(x + 1.15, y - .6);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawWindsock(ctx, x, y, size, seconds, wind, phase, theme) {
  const pulse = (.5 + .5 * Math.sin(seconds * 2.1 + phase)) ** 2;
  const stretch = clamp((wind.speed + wind.gust * pulse) / 16, 0, 1);
  const flutter = 1.35 + Math.min(wind.gust, 30) * (.02 + .12 * pulse);
  const heading = wind.variable ? seconds * .31 + Math.sin(seconds * .76 + phase) * .6 : wind.direction ?? 0;
  const dx = Math.sin(heading);
  const dy = -Math.cos(heading);
  const height = 12.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineCap = 'round';
  ctx.fillStyle = '#14262160';
  ctx.beginPath();
  ctx.ellipse(2.4, .35, 5, 1.25, .16, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = '#293632';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -height);
  ctx.stroke();
  ctx.lineWidth = .72;
  ctx.strokeStyle = theme === 'night' ? '#96adb6' : '#e6ead4';
  ctx.stroke();

  const wing = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const bounce = stretch * t * flutter * Math.sin(seconds * 9 - t * 5 + phase);
    const length = 1.2 + t * (2.6 + stretch * 12);
    const drop = (1 - stretch) * t * 9 + bounce;
    return [dx * length, dy * length - height + drop];
  });
  const edges = wing.map(([px, py], i) => {
    const [ax, ay] = wing[Math.max(0, i - 1)];
    const [bx, by] = wing[Math.min(wing.length - 1, i + 1)];
    const radius = mix(2.5, .62, i / 8) / (Math.hypot(bx - ax, by - ay) || 1);
    const nx = (ay - by) * radius;
    const ny = (bx - ax) * radius;
    return [[px + nx, py + ny], [px - nx, py - ny]];
  });
  const outline = new Path2D();
  outline.moveTo(...edges[0][0]);
  for (const [point] of edges.slice(1)) outline.lineTo(...point);
  for (const [, point] of edges.slice().reverse()) outline.lineTo(...point);
  outline.closePath();

  // Colour the individual bands, then shade the whole fabric as one surface.
  ctx.save();
  ctx.clip(outline);
  for (let i = 0; i < edges.length - 1; i++) {
    ctx.beginPath();
    ctx.moveTo(...edges[i][0]);
    ctx.lineTo(...edges[i + 1][0]);
    ctx.lineTo(...edges[i + 1][1]);
    ctx.lineTo(...edges[i][1]);
    ctx.closePath();
    ctx.fillStyle = i % 4 < 2 ? '#ec744d' : '#fff3d3';
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = .22;
    ctx.stroke();
  }
  const fabric = ctx.createLinearGradient(0, -height - 5, 0, -height + 4);
  fabric.addColorStop(0, '#fffce4a8');
  fabric.addColorStop(.47, '#fffce400');
  fabric.addColorStop(1, '#4d332c64');
  ctx.fillStyle = fabric;
  ctx.fillRect(-20, -34, 40, 36);
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#48382f94';
  ctx.lineWidth = .36;
  ctx.stroke(outline);
  ctx.fillStyle = '#ffd9aa';
  ctx.beginPath();
  ctx.arc(0, -height, .88, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function createWeatherEffects(map) {
  const host = map.getContainer();
  const pane = map.createPane('weather');
  const ground = pane.appendChild(document.createElement('canvas'));
  const atmosphere = pane.appendChild(document.createElement('canvas'));
  atmosphere.className = 'weather-effects';
  ground.className = 'weather-ground';
  for (const layer of [atmosphere, ground]) {
    layer.setAttribute('aria-hidden', 'true');
    layer.hidden = true;
  }

  const ctx = atmosphere.getContext('2d');
  const groundCtx = ground.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const drawClouds = createCloudRenderer();
  const precipitation = createPrecipitationRenderer();
  const lightning = createLightning();
  const drawRainLens = createRainLens(map);
  const mistSprites = new Map();
  let theme = 'day';
  let weather = sceneConditions(null);
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastDraw = 0;
  let elapsed = 0;
  let windVisible = false;
  let hasClouds = false;
  let hasMist = false;
  let hasPrecipitation = false;
  let thunderUntil = null;
  let rainLocations = [];
  let impactPoints = [];
  let lightLocations = [];
  let rainLights = [];

  function drawGround() {
    if (ground.hidden || !groundCtx) return;
    groundCtx.clearRect(0, 0, width, height);
    const scale = pixelsPerMetre(map.getZoom());
    drawRainImpacts(groundCtx, elapsed, impactPoints, scale, weather.level, AIR[theme]);
    if (!windVisible || map.getZoom() < 13.4) return;
    const size = Math.max(.84, scale * 2.5);
    for (const [i, location] of WINDSOCKS.entries()) {
      const { x, y } = map.latLngToContainerPoint(location);
      const margin = 33 * size;
      if (x < -margin || x > width + margin || y < -margin || y > height + margin) continue;
      drawWindsock(groundCtx, x, y, size, elapsed, weather.wind, i * 1.63, theme);
    }
  }

  function drawAir() {
    const flash = lightning(elapsed, weather.thunder && Date.now() < thunderUntil && !motion.matches && !document.hidden);
    if (atmosphere.dataset.lightning !== flash.phase) atmosphere.dataset.lightning = flash.phase;
    if (atmosphere.hidden || !ctx || !width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const palette = AIR[theme];
    if (hasMist) {
      if (!mistSprites.has(theme)) mistSprites.set(theme, makeMistSprite(palette));
      drawMist(ctx, width, height, elapsed, weather, mistSprites.get(theme));
    }
    if (weather.kind === 'rain') precipitation.glow(ctx, rainLights, weather.level, palette);
    const strike = flash.light ? lightningPosition(width, height, flash) : null;
    if (strike) scatterLightning(ctx, strike, flash.light);
    if (hasClouds) {
      const cloud = weather.cover ? weather : { ...weather, cover: 1 };
      drawClouds(ctx, width, height, elapsed, cloud, weather.thunder || weather.kind === 'rain' ? palette.storm : palette.cloud);
    }
    if (hasPrecipitation) precipitation.draw(ctx, width, height, elapsed, weather, palette, rainLights);
    if (strike) paintLightning(ctx, strike, flash);
    if (weather.kind === 'rain' && weather.level === 3) {
      drawRainLens(ctx, width, height, motion.matches ? 0 : elapsed, weather.wind);
    }
  }

  function animate(now) {
    if (!lastDraw || now - lastDraw >= 1000 / 35) {
      elapsed += lastDraw ? Math.min((now - lastDraw) / 1000, .07) : 0;
      lastDraw = now;
      drawAir();
      drawGround();
    }
    frame = requestAnimationFrame(animate);
  }

  function resize() {
    const size = map.getSize();
    width = size.x;
    height = size.y;
    const density = Math.min(devicePixelRatio || 1, 1.5);
    const physicalWidth = Math.ceil(width * density);
    const physicalHeight = Math.ceil(height * density);
    pane.style.width = `${width}px`;
    pane.style.height = `${height}px`;
    for (const [layer, context] of [[atmosphere, ctx], [ground, groundCtx]]) {
      if (layer.hidden || !context) continue;
      if (layer.width !== physicalWidth) layer.width = physicalWidth;
      if (layer.height !== physicalHeight) layer.height = physicalHeight;
      context.setTransform(density, 0, 0, density, 0, 0);
    }
  }

  function position() {
    const { x, y } = map.containerPointToLayerPoint([0, 0]);
    pane.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    const scale = pixelsPerMetre(map.getZoom());
    impactPoints = weather.kind === 'rain' && scale >= .24
      ? rainLocations.map(([lat, lon, phase]) => ({ ...map.latLngToContainerPoint([lat, lon]), phase }))
        .filter((point) => point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height)
      : [];
    rainLights = weather.kind === 'rain' ? projectRainLights(map, lightLocations, scale, width, height) : [];
    drawGround();
    if (motion.matches && weather.kind === 'rain') drawAir();
  }

  function updateMotion() {
    const moving = !motion.matches && !document.hidden
      && (hasClouds || hasMist || hasPrecipitation || (windVisible && weather.wind.speed + weather.wind.gust > 0));
    if (moving && !frame) frame = requestAnimationFrame(animate);
    if (!moving && frame) {
      cancelAnimationFrame(frame);
      frame = lastDraw = 0;
    }
    atmosphere.dataset.motion = moving ? 'running' : 'still';
    drawAir();
    drawGround();
  }

  map.on('move viewreset', position);
  map.on('resize', () => {
    resize();
    position();
    drawAir();
  });
  position();
  document.addEventListener('visibilitychange', updateMotion);
  motion.addEventListener('change', updateMotion);

  return {
    setAirfield(airport, scene) {
      rainLocations = pavedRainLocations(airport, scene);
      lightLocations = rainLightLocations(airport, scene);
      position();
    },

    update(report, nextTheme, visible, expiresAt) {
      const next = visible ? sceneConditions(report) : sceneConditions(null);
      theme = nextTheme;
      weather = next;
      thunderUntil = next.thunder ? expiresAt : null;
      hasClouds = Boolean(next.cover || next.thunder);
      hasMist = next.mist > .17;
      hasPrecipitation = next.level > 0 && ['rain', 'snow', 'ice'].includes(next.kind);
      windVisible = next.wind.speed !== null && (next.wind.speed === 0 || next.wind.variable || next.wind.direction !== null);
      atmosphere.hidden = !hasClouds && !hasPrecipitation && !next.haze;
      ground.hidden = !windVisible && next.kind !== 'rain';
      host.dataset.weatherPrecipitation = next.kind;
      host.dataset.weatherPavement = visible ? weatherPavement(report) : 'unknown';
      atmosphere.style.setProperty('--weather-haze', AIR[theme].haze);
      atmosphere.style.setProperty('--weather-edge-haze', (next.haze * .94).toFixed(3));
      atmosphere.style.setProperty('--weather-centre-haze', (next.haze * .48).toFixed(3));
      atmosphere.style.setProperty('--weather-rain-veil', next.kind === 'rain' ? (next.level * .065).toFixed(3) : '0');
      resize();
      position();
      updateMotion();
    },
  };
}
