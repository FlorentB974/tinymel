const FIRST_STRIKE = 1.5;
const CORE_DURATION = .28;
const AFTERGLOW_DURATION = .74;

const OFF = { phase: 'off' };
const ARMED = { phase: 'armed' };

const CHANNEL = new Path2D('M0 0 L-.04 .14 L.06 .23 L.015 .37 L.14 .48 L.098 .59 L.186 .69 L.143 .80 L.228 .91 L.193 1');
const BRANCHES = new Path2D('M.015 .37 L-.075 .46 L-.12 .44 L-.154 .55 L-.227 .60 M.098 .59 L.02 .69 L.047 .76 L-.025 .84');

function random(index, salt) {
  const noise = Math.sin(index * 53.67 + salt * 19.71) * 48271.876;
  return noise - Math.floor(noise);
}

export function createLightning() {
  let next = Infinity;
  let started = -Infinity;
  let sequence = 0;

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
    }
    const age = now - started;
    if (age >= AFTERGLOW_DURATION) return ARMED;

    const charge = Math.min(1, (age + .025) / .09);
    const light = charge * Math.exp(-Math.max(0, age - .065) * 5.8);
    return {
      phase: age < CORE_DURATION ? 'strike' : 'afterglow',
      sequence,
      light,
      core: age < CORE_DURATION ? charge * (1 - age / CORE_DURATION) ** .56 : 0,
    };
  };
}

export function lightningPosition(width, height, { sequence }) {
  // Anchor the first strike at the leading upper-right cloud bank.
  const mobile = width < 580;
  const offset = sequence === 1 ? 0 : (random(sequence, 1) - .5) * .08;
  return {
    x: width * ((mobile ? .84 : .76) + offset),
    y: Math.min(36, height * .037),
    length: Math.min(mobile ? width * .24 : width * .135, height * .225, 178),
    mirror: (mobile ? sequence % 2 === 0 : sequence % 2 !== 0) ? -1 : 1,
  };
}

function glow(ctx, x, y, radiusX, radiusY, intensity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radiusX, radiusY);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  halo.addColorStop(0, `rgba(220, 229, 255, ${intensity})`);
  halo.addColorStop(.26, `rgba(177, 202, 252, ${intensity * .63})`);
  halo.addColorStop(.57, `rgba(138, 169, 231, ${intensity * .25})`);
  halo.addColorStop(1, 'rgba(138, 169, 231, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function scatterLightning(ctx, { x, y, length }, light) {
  glow(ctx, x, y + length * .21, length * 1.53, length * .78, light * .36);
  glow(ctx, x + length * .13, y, length * .77, length * .49, light * .34);
}

export function paintLightning(ctx, { x, y, length, mirror }, { light, core }) {
  ctx.save();
  // Lift the cloud and precipitation already painted on the atmosphere canvas.
  // The terrain and UI live on separate layers.
  ctx.globalCompositeOperation = 'source-atop';
  glow(ctx, x, y + length * .07, length * 1.3, length * .79, light * .82);
  glow(ctx, x + mirror * length * .11, y + length * .42, length * .59, length * .57, light * .32);
  ctx.restore();
  if (!core) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror * length, length);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const channelColour = ctx.createLinearGradient(0, 0, 0, 1);
  channelColour.addColorStop(0, '#c8dbff10');
  channelColour.addColorStop(.16, '#e0edff');
  channelColour.addColorStop(.61, '#e7f2fff0');
  channelColour.addColorStop(1, '#b3d8ff35');

  const channelGlow = ctx.createLinearGradient(0, 0, 0, 1);
  channelGlow.addColorStop(0, '#a8c9fb10');
  channelGlow.addColorStop(.2, '#a8c9fbb8');
  channelGlow.addColorStop(.53, '#a8c9fbaf');
  channelGlow.addColorStop(1, '#a8c9fb00');
  ctx.globalAlpha = core * .61;
  ctx.strokeStyle = channelGlow;
  ctx.lineWidth = 6 / length;
  ctx.shadowColor = '#93aef7';
  ctx.shadowBlur = 10;
  ctx.stroke(CHANNEL);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = core * .94;
  ctx.strokeStyle = channelColour;
  ctx.lineWidth = 1.6 / length;
  ctx.stroke(CHANNEL);
  ctx.globalAlpha = core * .66;
  ctx.lineWidth = .83 / length;
  ctx.stroke(BRANCHES);
  ctx.restore();
}
