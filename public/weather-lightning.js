const FIRST_STRIKE = 1.5;
const CORE_DURATION = .28;
const AFTERGLOW_DURATION = .74;

const OFF = { phase: 'off' };
const ARMED = { phase: 'armed' };

const LEADER = [
  [0, -.08], [.029, .042], [.062, .117], [.043, .147], [.101, .235], [.058, .282],
  [.021, .363], [-.041, .409], [-.031, .431], [-.071, .512], [.023, .585],
  [.013, .611], [.079, .665], [.071, .732], [.164, .831], [.148, .894], [.183, 1.045],
];

function random(index, salt) {
  const noise = Math.sin(index * 53.67 + salt * 19.71) * 48271.876;
  return noise - Math.floor(noise);
}

function addFineTurns(points, seed) {
  const result = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    const [endX, endY] = points[i];
    const dx = endX - x;
    const dy = endY - y;
    const divisions = Math.ceil(Math.hypot(dx, dy) * 42);
    for (let j = 1; j < divisions; j++) {
      const t = j / divisions;
      const grain = random(i * 9 + j, seed) - .5;
      result.push([x + dx * t + grain * .027, y + dy * t + grain * .012]);
    }
    result.push(points[i]);
  }
  return result;
}

function strokePath(points) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  for (const point of points.slice(1)) path.lineTo(...point);
  return path;
}

function filament(points, halfWidth, seed) {
  const shape = new Path2D();
  const reverse = [];
  for (const [i, [x, y]] of points.entries()) {
    const [ax, ay] = points[Math.max(0, i - 1)];
    const [bx, by] = points[Math.min(points.length - 1, i + 1)];
    const taper = (1 - i / (points.length - 1)) ** .62;
    const directionLength = Math.hypot(bx - ax, by - ay) || 1;
    const radius = halfWidth * taper * (.82 + random(i, seed) * .33) / directionLength;
    const nx = (ay - by) * radius;
    const ny = (bx - ax) * radius;
    if (i === 0) shape.moveTo(x + nx, y + ny);
    else shape.lineTo(x + nx, y + ny);
    reverse.push([x - nx, y - ny]);
  }
  for (const point of reverse.reverse()) shape.lineTo(...point);
  shape.closePath();
  return shape;
}

function makeBolt(seed) {
  const leader = LEADER.map(([x, y], i) => [x + (random(i, seed) - .5) * .065 * Math.min(i / 3, 1), y]);
  const points = addFineTurns(leader, seed);
  const outerFork = [leader[7], [-.103, .424], [-.143, .49], [-.197, .501], [-.219, .588], [-.283, .612], [-.326, .689]];
  const upperFork = [leader[4], [.147, .249], [.186, .309], [.181, .337], [.259, .381], [.284, .438]];
  const forks = [
    [outerFork, .0034],
    [[outerFork[2], [-.172, .451], [-.235, .463], [-.279, .502]], .0017],
    [upperFork, .0029],
    [[upperFork[3], [.23, .338], [.253, .309], [.309, .319]], .0014],
    [[leader[12], [.147, .68], [.173, .746], [.249, .78], [.28, .85]], .0021],
  ];
  const branches = new Path2D();
  for (const [i, [fork, width]] of forks.entries()) {
    branches.addPath(filament(addFineTurns(fork, seed + i + 1), width, seed + i + 1));
  }
  return { halo: strokePath(points), leader: filament(points, .0056, seed), branches };
}

export function createLightning() {
  let next = Infinity;
  let started = -Infinity;
  let sequence = 0;
  let bolt;

  return (now, enabled) => {
    if (!enabled) {
      next = Infinity;
      started = -Infinity;
      return OFF;
    }
    if (next === Infinity) next = now + FIRST_STRIKE;
    if (now >= next) {
      started = now;
      next = now + 11 + random(++sequence, 3) * 9;
      bolt = makeBolt(sequence);
    }
    const age = now - started;
    if (age >= AFTERGLOW_DURATION) return ARMED;

    const light = Math.min(1, (age + .012) / .043) * Math.exp(-Math.max(0, age - .041) * 6.1);
    const leaderAge = Math.max(0, age - .022);
    const core = (1 - Math.exp(-leaderAge * 212)) * Math.exp(-leaderAge * 5.7);
    return {
      phase: age < CORE_DURATION ? 'strike' : 'afterglow',
      sequence,
      light,
      core: age < CORE_DURATION ? core * (1 - age / CORE_DURATION) ** .31 : 0,
      bolt,
    };
  };
}

export function lightningPosition(width, height, { sequence }) {
  // On phones the lower-left bank stays visible beneath the weather card.
  const mobile = width < 580;
  const offset = sequence === 1 ? 0 : (random(sequence, 1) - .5) * .08;
  return {
    x: width * ((mobile ? .095 : .76) + offset),
    y: mobile ? height * .713 : Math.min(35, height * .035),
    length: Math.min(mobile ? width * .25 : width * .15, height * (mobile ? .19 : .25), 196),
    mirror: !mobile && sequence % 2 !== 0 ? -1 : 1,
  };
}

function glow(ctx, x, y, radiusX, radiusY, intensity, colour = '182, 203, 251') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radiusX, radiusY);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  halo.addColorStop(0, `rgba(${colour}, ${intensity})`);
  halo.addColorStop(.2, `rgba(${colour}, ${intensity * .69})`);
  halo.addColorStop(.55, `rgba(${colour}, ${intensity * .22})`);
  halo.addColorStop(1, `rgba(${colour}, 0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function scatterLightning(ctx, { x, y, length, mirror }, light) {
  glow(ctx, x, y + length * .18, length * 1.46, length * .76, light * .29);
  glow(ctx, x - mirror * length * .58, y - length * .075, length * 1.02, length * .34, light * .20, '162, 182, 238');
}

export function paintLightning(ctx, { x, y, length, mirror }, { light, core, bolt }) {
  ctx.save();
  // Lift the cloud and precipitation already painted on the atmosphere canvas.
  // The terrain and UI live on separate layers.
  ctx.globalCompositeOperation = 'source-atop';
  glow(ctx, x + mirror * length * .31, y + length * .37, length * .94, length * .55, light * .21, '21, 36, 66');
  glow(ctx, x, y - length * .06, length * 1.14, length * .55, light * .67, '180, 196, 245');
  glow(ctx, x - mirror * length * .39, y - length * .075, length * .61, length * .32, light * .84, '230, 228, 255');
  glow(ctx, x + mirror * length * .08, y + length * .39, length * .60, length * .50, light * .26);
  ctx.restore();
  if (!core) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror * length, length);
  const channelColour = ctx.createLinearGradient(0, 0, 0, 1);
  channelColour.addColorStop(0, '#e0e3ff58');
  channelColour.addColorStop(.14, '#fffaff');
  channelColour.addColorStop(.60, '#fbf7ff');
  channelColour.addColorStop(.84, '#e0e8ffb6');
  channelColour.addColorStop(1, '#b3c3ff46');

  const channelGlow = ctx.createLinearGradient(0, 0, 0, 1);
  channelGlow.addColorStop(0, '#a89dfc22');
  channelGlow.addColorStop(.2, '#acbdffab');
  channelGlow.addColorStop(.54, '#aec4ff83');
  channelGlow.addColorStop(1, '#aaabff00');
  ctx.globalAlpha = core * .47;
  ctx.strokeStyle = channelGlow;
  ctx.lineWidth = 3.4 / length;
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#9aaef8';
  ctx.shadowBlur = 7;
  ctx.stroke(bolt.halo);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = Math.min(1, core * 1.68);
  ctx.fillStyle = channelColour;
  ctx.fill(bolt.leader);
  ctx.globalAlpha = Math.min(.82, core * 1.18);
  ctx.fill(bolt.branches);
  ctx.restore();
}
