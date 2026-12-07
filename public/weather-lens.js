const LENS_DROPS = [
  { x: .042, y: .32, size: .89, phase: .28, period: 6.8 },
  { x: .117, y: .69, size: .54, phase: .57, period: 7.1 },
  { x: .963, y: .27, size: 1, phase: .40, period: 8.2 },
  { x: .892, y: .53, size: .55, phase: .71, period: 6.4 },
  { x: .831, y: .88, size: .71, phase: .16, period: 8.5 },
];

const DROP = new Path2D('M-.57 -.76 C-.21 -.99 .37 -.90 .64 -.60 C.90 -.31 .86 .28 .60 .66 C.35 1.03 -.22 1.10 -.55 .79 C-.85 .51 -.94 .09 -.85 -.29 C-.78 -.58 -.70 -.67 -.57 -.76Z');
const UPPER_GLINT = new Path2D('M-.62 -.57 C-.51 -.72 -.28 -.80 -.08 -.78');
const LOWER_GLINT = new Path2D('M.08 .89 C.37 .85 .56 .66 .63 .53');
const clamp = (value) => Math.max(0, Math.min(1, value));
const SAMPLE_SIZE = 84;

function sampleView(ctx, layers, x, y, radius) {
  // Sample both scenery and the rain/cloud canvas, so the lens refracts the weather too.
  const sample = radius * 2.65;
  ctx.clearRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  for (const { canvas, left, top, width, height } of layers) {
    const scaleX = canvas.width / width;
    const scaleY = canvas.height / height;
    ctx.drawImage(canvas, (x - left - sample) * scaleX, (y - top - sample) * scaleY,
      sample * 2 * scaleX, sample * 2 * scaleY, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  }
}

function paintDrop(ctx, sample, x, y, radius, opacity, slide) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius * (1 - slide * .19), radius * (1 + slide * .62));
  ctx.save();
  ctx.clip(DROP);
  ctx.globalAlpha = opacity * .52;
  ctx.scale(-1, -1);
  ctx.drawImage(sample, -1.08, -1.16, 2.16, 2.32);
  ctx.restore();

  const water = ctx.createLinearGradient(0, -.90, 0, 1);
  water.addColorStop(0, '#05132076');
  water.addColorStop(.22, '#233f582a');
  water.addColorStop(.64, '#cff6fb0b');
  water.addColorStop(1, '#c4e9fa74');
  ctx.globalAlpha = opacity;
  ctx.fillStyle = water;
  ctx.fill(DROP);
  ctx.strokeStyle = water;
  ctx.lineWidth = .11;
  ctx.stroke(DROP);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d3eeff9d';
  ctx.lineWidth = .078;
  ctx.stroke(UPPER_GLINT);
  ctx.strokeStyle = '#c9e4f55a';
  ctx.lineWidth = .092;
  ctx.stroke(LOWER_GLINT);
  ctx.restore();
}

export function createRainLens(map) {
  const host = map.getContainer();
  const scenery = map.getPane('scenery');
  const sample = document.createElement('canvas');
  sample.width = sample.height = SAMPLE_SIZE;
  const sampleCtx = sample.getContext('2d');
  return (ctx, width, height, time, wind) => {
    if (!scenery || !sampleCtx) return;
    const hostRect = host.getBoundingClientRect();
    const layers = [...scenery.querySelectorAll('.scene-canvas')].flatMap((canvas) => {
      const rect = canvas.getBoundingClientRect();
      return rect.width && rect.height && canvas.width && canvas.height ? [{
        canvas, left: rect.left - hostRect.left, top: rect.top - hostRect.top, width: rect.width, height: rect.height,
      }] : [];
    });
    if (!layers.length) return;
    layers.push({ canvas: ctx.canvas, left: 0, top: 0, width, height });

    const radius = Math.min(13.5, 6.5 + width / 155);
    const breeze = Math.sin(wind.direction ?? 0) * Math.min(15, (wind.speed ?? 0) * .5);
    for (const drop of LENS_DROPS) {
      const phase = (time / drop.period + drop.phase) % 1;
      const opacity = Math.min(clamp(phase * 7), clamp((1 - phase) * 7)) * .67;
      const slide = clamp((phase - .53) / .47) ** 3;
      const x = width * drop.x + breeze * slide;
      const y = height * drop.y + slide * height * .145;
      sampleView(sampleCtx, layers, x, y, radius * drop.size);
      paintDrop(ctx, sample, x, y, radius * drop.size, opacity, slide);
    }
  };
}
