// Standard fleet paint schemes. The live feed identifies an operator, while
// special paint on individual registrations can differ from that fleet.
const white = '#f9f8ef';
const liveries = {
  QFA: { title: 'QANTAS', body: white, tail: '#d92d35', rear: '#d92d35', tip: '#d92d35', badge: 'kangaroo' },
  QLK: { title: 'QANTASLINK', body: white, tail: '#d92d35', rear: '#d92d35', tip: '#d92d35', badge: 'kangaroo' },
  JST: { title: 'Jetstar', body: '#bfc9cf', tail: '#ed772b', engine: '#eb782f', ink: '#222734', tip: '#ed772b', badge: 'star' },
  VOZ: { title: 'Virgin Australia', body: white, tail: '#cf173a', ink: '#ba2343', badge: 'virgin' },
  REX: { title: 'rex', body: white, tail: '#25366b', engine: '#243b79', ink: '#35467a', badge: 'rex' },
  ANZ: { title: 'AIR NEW ZEALAND', body: white, tail: '#182426', rear: '#182426', tip: '#182426', badge: 'koru' },
  SIA: { title: 'SINGAPORE AIRLINES', body: white, tail: '#223458', stripe: ['#243d72', '#d5a243'], badge: 'bird' },
  UAE: { title: 'Emirates', body: white, tail: '#eee8d8', ink: '#9b7029', tip: '#bd2437', badge: 'flag' },
  CPA: { title: 'CATHAY PACIFIC', body: '#e6efec', tail: '#245d5c', stripe: ['#398e80'], badge: 'brushwing' },
  CSN: { title: 'CHINA SOUTHERN', body: white, tail: '#244882', stripe: ['#3165a0'], badge: 'flower' },
  CES: { title: 'CHINA EASTERN', body: white, tail: white, ink: '#1c386c', badge: 'ribbon' },
  CCA: { title: 'AIR CHINA', body: white, tail: white, stripe: ['#b42c41'], badge: 'redBird' },
  CAL: { title: 'CHINA AIRLINES', body: white, tail: white, stripe: ['#547ea1'], badge: 'flower' },
  UAL: { title: 'UNITED', body: white, tail: '#136497', engine: '#2270a3', badge: 'globe' },
  JAL: { title: 'JAPAN AIRLINES', body: white, tail: white, badge: 'crane' },
  HAL: { title: 'HAWAIIAN', body: white, tail: '#654585', rear: '#8266ad', badge: 'flower' },
  HVN: { title: 'Vietnam Airlines', body: '#137d89', tail: '#126b79', ink: white, engine: '#186b78', badge: 'lotus' },
  MAS: { title: 'malaysia airlines', body: white, tail: white, ink: '#273f72', badge: 'ribbon' },
  THA: { title: 'THAI', body: white, tail: '#59295f', rear: '#662b76', ink: '#5a2a61', badge: 'lotus' },
  AAR: { title: 'ASIANA AIRLINES', body: '#ede8df', tail: '#829096', ink: '#344051', badge: 'ribbon' },
  KAL: { title: 'KOREAN AIR', body: '#90c4de', tail: '#83b6d1', ink: '#22466e', badge: 'roundel' },
  AXM: { title: 'airasia', body: '#d92233', tail: '#d92233', engine: '#d92233', ink: white, badge: 'airasia' },
  VJC: { title: 'vietjetair.com', body: '#df273e', tail: '#df273e', engine: '#da293b', ink: '#fff0a1', badge: 'ribbon' },
  TGW: { title: 'Scoot', body: white, tail: '#f6c53c', rear: '#f6c53c', engine: '#f6c53c', ink: '#332e27' },
  SDC: { title: 'SUNCLASS', body: white, tail: '#e77746' },
  FJI: { title: 'FIJI AIRWAYS', body: white, tail: '#4b352b', ink: '#4b352b', badge: 'grid' },
  ETD: { title: 'ETIHAD', body: '#f2eee0', tail: '#c49a5e', ink: '#8c6430', badge: 'grid' },
  QTR: { title: 'QATAR', body: '#f0efeb', tail: '#dcddda', ink: '#742446', badge: 'oryx' },
  PAL: { title: 'Philippines', body: white, tail: white, badge: 'philippines' },
};

const aliases = {
  QF: 'QFA', JQ: 'JST', VA: 'VOZ', VJ: 'VJC',
  ZL: 'REX', RXA: 'REX', NZ: 'ANZ', SQ: 'SIA', EK: 'UAE', CX: 'CPA', CZ: 'CSN',
  MU: 'CES', CA: 'CCA', CI: 'CAL', UA: 'UAL', JL: 'JAL', HA: 'HAL', VN: 'HVN',
  MH: 'MAS', TG: 'THA', OZ: 'AAR', KE: 'KAL', AK: 'AXM', XAX: 'AXM', D7: 'AXM',
  FJ: 'FJI', EY: 'ETD', QR: 'QTR', PR: 'PAL', TR: 'TGW',
};
const operatorCodes = new Map([
  ['qantaslink', 'QLK'], ['qantas airways', 'QFA'], ['qantas', 'QFA'],
  ['jetstar airways', 'JST'], ['jetstar', 'JST'], ['virgin australia', 'VOZ'],
  ['regional express', 'REX'], ['rex airlines', 'REX'], ['emirates airline', 'UAE'],
  ['airasia x', 'AXM'], ['airasia', 'AXM'], ['malaysia airlines', 'MAS'],
]);

const neutral = { body: white, tail: '#59737c', tip: '#879b9f' };

export function airlinePaint(aircraft) {
  const operator = String(aircraft.operator ?? '').trim().toLowerCase();
  const prefix = String(aircraft.flight ?? '').trim().toUpperCase().match(/^([A-Z][A-Z0-9][A-Z]?)(?=\d)/)?.[1];
  const byCallsign = liveries[aliases[prefix] ?? prefix];
  return byCallsign ?? liveries[operatorCodes.get(operator)]
    ?? Object.values(liveries).find(({ title }) => title.toLowerCase() === operator) ?? neutral;
}

function poly(ctx, points, color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function disk(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// Painted shapes are drawn in the plane of the tail fin, with the geometry
// clipping the design to the fin outline.
export function paintTailBadge(ctx, kind, mirror) {
  const cream = '#fff8e5';
  if (kind === 'flag') {
    poly(ctx, [[0, 0], [1, 0], [1, .35], [0, .64]], '#148551');
    poly(ctx, [[0, .7], [1, .44], [1, .67], [0, .94]], '#30383b');
    poly(ctx, [[.10, 0], [.37, 0], [.47, 1], [.15, 1]], '#c82639');
    return;
  }
  if (kind === 'philippines' || kind === 'ribbon') {
    poly(ctx, [[0, .20], [1, .02], [.78, .45], [0, .67]], '#d83a45');
    poly(ctx, [[0, .93], [.88, .25], [.94, .64], [0, 1]], '#285a93');
    if (kind === 'philippines') disk(ctx, .47, .57, .11, '#f8bd49');
    return;
  }
  if (kind === 'kangaroo') {
    ctx.save();
    if (mirror) { ctx.translate(1, 0); ctx.scale(-1, 1); }
    poly(ctx, [[.19, .72], [.34, .60], [.43, .48], [.50, .43], [.56, .27], [.65, .22], [.63, .31],
      [.75, .32], [.69, .39], [.59, .40], [.57, .50], [.75, .65], [.69, .68], [.53, .57], [.46, .68], [.39, .69]], cream);
    ctx.restore();
    return;
  }
  if (kind === 'star') {
    const points = Array.from({ length: 10 }, (_, i) => {
      const angle = i * Math.PI / 5 - Math.PI / 2;
      const radius = i % 2 ? .125 : .28;
      return [.50 + Math.cos(angle) * radius, .50 + Math.sin(angle) * radius];
    });
    poly(ctx, points, '#263039');
    return;
  }
  if (['virgin', 'rex', 'airasia'].includes(kind)) {
    ctx.fillStyle = cream;
    ctx.font = kind === 'rex' ? 'bold .35px sans-serif' : 'italic bold .25px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText({ virgin: 'Virgin', rex: 'rex', airasia: 'airasia' }[kind], .53, .61, .68);
    return;
  }
  if (kind === 'koru' || kind === 'globe') {
    ctx.strokeStyle = cream;
    ctx.lineWidth = .061;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const angle = i / 32 * Math.PI * 2.45;
      const radius = kind === 'koru' ? .26 - i * .006 : .23;
      ctx.lineTo(.52 + radius * Math.cos(angle), .53 + radius * Math.sin(angle));
    }
    ctx.stroke();
    if (kind === 'globe') for (const y of [.43, .54, .65]) poly(ctx, [[.36, y], [.70, y], [.69, y + .03], [.36, y + .03]], cream);
    return;
  }
  if (kind === 'crane' || kind === 'roundel') {
    disk(ctx, .52, .52, .24, '#c62842');
    poly(ctx, [[.37, .55], [.69, .43], [.64, .61], [.44, .65]], kind === 'crane' ? cream : '#2c5f9e');
    return;
  }
  if (kind === 'lotus' || kind === 'flower') {
    const shade = kind === 'lotus' ? '#ecd28e' : '#e75375';
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * .4;
      disk(ctx, .52 + Math.sin(angle) * .14, .52 + Math.cos(angle) * .14, .095, shade);
    }
    disk(ctx, .52, .52, .075, cream);
    return;
  }
  if (kind === 'grid') {
    for (const x of [.39, .54, .69]) for (const y of [.38, .57]) {
      poly(ctx, [[x, y - .064], [x + .064, y], [x, y + .064], [x - .064, y]], cream);
    }
    return;
  }
  const mark = kind === 'bird' ? '#e3bb64' : kind === 'redBird' || kind === 'oryx' ? '#9a254a' : cream;
  if (kind) poly(ctx, [[.24, .58], [.32, .50], [.69, .33], [.76, .42], [.60, .52], [.41, .58], [.63, .63]], mark);
}
