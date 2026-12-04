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
  THY: { title: 'TURKISH AIRLINES', body: white, tail: '#c82032', ink: '#1d2b3a', badge: 'globe' },
  ANA: { title: 'ANA', body: white, tail: '#153a7a', stripe: ['#184896'], ink: '#153a7a', badge: 'ana' },
  GIA: { title: 'Garuda Indonesia', body: white, tail: '#1b6d8a', engine: '#1b6d8a', ink: '#184b6b', badge: 'bird' },
  BTK: { title: 'Batik Air', body: white, tail: '#742862', rear: '#9a2759', ink: '#6e2152', badge: 'flower' },
  ALK: { title: 'SriLankan', body: white, tail: '#1e3968', stripe: ['#c4263b', '#e0a938'], ink: '#1e3968', badge: 'bird' },
  RBA: { title: 'Royal Brunei', body: white, tail: '#f4c73c', rear: '#f4c73c', ink: '#2c2c28', badge: 'ribbon' },
  LAN: { title: 'LATAM', body: white, tail: '#27245b', ink: '#27245b', badge: 'latam' },
  AIC: { title: 'AIR INDIA', body: white, tail: '#c42138', stripe: ['#4e2466', '#d84534'], ink: '#8b1e3b', badge: 'ribbon' },
  CEB: { title: 'cebu pacific', body: white, tail: '#f5c72c', rear: '#0c78b8', ink: '#0c78b8', badge: 'sun' },
  CXA: { title: 'XIAMENAIR', body: white, tail: '#1b68a8', stripe: ['#2680c4'], ink: '#1b68a8', badge: 'bird' },
  CHH: { title: 'HAINAN AIRLINES', body: white, tail: '#c82034', stripe: ['#d68e2e'], ink: '#9e1c2b', badge: 'redBird' },
  CSH: { title: 'SHANGHAI AIRLINES', body: white, tail: '#c82436', ink: '#9e1d2b', badge: 'crane' },
  CSC: { title: 'SICHUAN AIRLINES', body: white, tail: '#c62436', ink: '#a31f2d', badge: 'redBird' },
  DKH: { title: 'JUNEYAO AIR', body: white, tail: '#9e285a', ink: '#87204d', badge: 'flower' },
  CBJ: { title: 'CAPITAL AIRLINES', body: white, tail: '#c92338', ink: '#9e1c2e', badge: 'redBird' },
  UTY: { title: 'Alliance', body: white, tail: '#1c3c6e', rear: '#1c3c6e', ink: '#1c3c6e', badge: 'star' },
  LNK: { title: 'Link Airways', body: white, tail: '#1a5e78', stripe: ['#257a94'], ink: '#1a5e78', badge: 'ribbon' },
  SHP: { title: 'Sharp Airlines', body: white, tail: '#1d4d82', stripe: ['#c92f3b'], ink: '#1d4d82', badge: 'ribbon' },
  NWK: { title: 'QANTASLINK', body: white, tail: '#d92d35', rear: '#d92d35', tip: '#d92d35', badge: 'kangaroo' },
  EFA: { title: 'QANTAS FREIGHT', body: white, tail: '#d92d35', rear: '#d92d35', tip: '#d92d35', badge: 'kangaroo' },
  TFX: { title: 'TEAM GLOBAL', body: '#e9ebea', tail: '#0b785c', stripe: ['#0b785c'], ink: '#0b785c', badge: 'ribbon' },
  PFY: { title: 'Pel-Air', body: white, tail: '#1c3a62', stripe: ['#2c5a8a'], ink: '#1c3a62', badge: 'ribbon' },
  FDX: { title: 'FedEx', body: white, tail: '#4d148c', ink: '#4d148c', badge: 'fedex' },
  UPS: { title: 'UPS', body: white, tail: '#351c15', rear: '#351c15', engine: '#351c15', ink: '#351c15', badge: 'shield' },
  DHL: { title: 'DHL', body: '#f7c72c', tail: '#f7c72c', rear: '#d40511', engine: '#f7c72c', ink: '#d40511', badge: 'dhl' },
  AMV: { title: 'AMBULANCE', body: white, tail: '#176480', stripe: ['#2689a4'], ink: '#176480', badge: 'cross' },
  RFD: { title: 'RFDS', body: white, tail: '#1a4278', stripe: ['#c42636'], ink: '#1a4278', badge: 'cross' },
  POL: { title: 'POLICE', body: '#1f365c', tail: '#1f365c', stripe: ['#e2e7ec'], ink: '#f2f5f7', badge: 'star' },
};

const aliases = {
  QF: 'QFA', JQ: 'JST', VA: 'VOZ', VJ: 'VJC',
  ZL: 'REX', RXA: 'REX', NZ: 'ANZ', SQ: 'SIA', EK: 'UAE', CX: 'CPA', CZ: 'CSN',
  MU: 'CES', CA: 'CCA', CI: 'CAL', UA: 'UAL', JL: 'JAL', HA: 'HAL', VN: 'HVN',
  MH: 'MAS', TG: 'THA', OZ: 'AAR', KE: 'KAL', AK: 'AXM', XAX: 'AXM', D7: 'AXM',
  FJ: 'FJI', EY: 'ETD', QR: 'QTR', PR: 'PAL', TR: 'TGW',
  TK: 'THY', NH: 'ANA', GA: 'GIA', ID: 'BTK', OD: 'BTK', MXD: 'BTK',
  UL: 'ALK', BI: 'RBA', LA: 'LAN', LPE: 'LAN', AI: 'AIC', '5J': 'CEB',
  MF: 'CXA', HU: 'CHH', FM: 'CSH', '3U': 'CSC', HO: 'DKH', JD: 'CBJ',
  QQ: 'UTY', FC: 'LNK', SH: 'SHP', FX: 'FDX', '5X': 'UPS',
  TMN: 'DHL', SQC: 'SIA', FD: 'AXM',
};
const operatorCodes = new Map([
  ['qantaslink', 'QLK'], ['qantas airways', 'QFA'], ['qantas freight', 'EFA'], ['express freighters', 'EFA'],
  ['qantas', 'QFA'], ['jetstar airways', 'JST'], ['jetstar', 'JST'], ['virgin australia', 'VOZ'],
  ['regional express', 'REX'], ['rex airlines', 'REX'], ['emirates airline', 'UAE'], ['emirates', 'UAE'],
  ['airasia x', 'AXM'], ['airasia', 'AXM'], ['malaysia airlines', 'MAS'],
  ['turkish airlines', 'THY'], ['all nippon airways', 'ANA'], ['garuda indonesia', 'GIA'],
  ['batik air', 'BTK'], ['srilankan airlines', 'ALK'], ['royal brunei', 'RBA'],
  ['latam airlines', 'LAN'], ['latam', 'LAN'], ['air india', 'AIC'], ['cebu pacific', 'CEB'],
  ['xiamenair', 'CXA'], ['xiamen airlines', 'CXA'], ['hainan airlines', 'CHH'],
  ['shanghai airlines', 'CSH'], ['sichuan airlines', 'CSC'], ['juneyao air', 'DKH'],
  ['beijing capital', 'CBJ'], ['alliance airlines', 'UTY'], ['link airways', 'LNK'],
  ['sharp airlines', 'SHP'], ['network aviation', 'NWK'], ['pel-air', 'PFY'],
  ['team global express', 'TFX'], ['toll aviation', 'TFX'], ['fedex', 'FDX'], ['federal express', 'FDX'],
  ['united parcel service', 'UPS'], ['tasman cargo', 'DHL'], ['dhl', 'DHL'],
  ['ambulance victoria', 'AMV'], ['air ambulance victoria', 'AMV'],
  ['royal flying doctor', 'RFD'], ['victoria police', 'POL'],
]);
const sortedOperatorKeys = [...operatorCodes.entries()].sort((a, b) => b[0].length - a[0].length);

const neutral = { body: white, tail: '#59737c', tip: '#879b9f' };

export function airlinePaint(aircraft) {
  const operator = String(aircraft.operator ?? '').trim().toLowerCase();
  const prefix = String(aircraft.flight ?? '').trim().toUpperCase().match(/^([A-Z]{2,3}|[A-Z][0-9]|[0-9][A-Z])(?=\d)/)?.[1];
  const byCallsign = liveries[aliases[prefix] ?? prefix];
  if (byCallsign) return byCallsign;
  if (operator) {
    const exact = liveries[operatorCodes.get(operator)];
    if (exact) return exact;
    for (const [key, code] of sortedOperatorKeys) {
      if (operator.includes(key)) return liveries[code];
    }
    const byTitle = Object.values(liveries).find(({ title }) => title.toLowerCase() === operator);
    if (byTitle) return byTitle;
  }
  return neutral;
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
  if (kind === 'cross') {
    poly(ctx, [[.44, .31], [.60, .31], [.60, .71], [.44, .71]], '#dc2838');
    poly(ctx, [[.32, .43], [.72, .43], [.72, .59], [.32, .59]], '#dc2838');
    return;
  }
  if (kind === 'fedex') {
    poly(ctx, [[.54, 0], [1, 0], [1, 1], [.44, 1]], '#ff6200');
    return;
  }
  if (kind === 'latam') {
    poly(ctx, [[0, .58], [.78, .12], [.88, .35], [0, .82]], '#e41e4d');
    poly(ctx, [[0, .82], [.88, .35], [.96, .58], [0, 1]], '#87519c');
    return;
  }
  if (kind === 'ana') {
    poly(ctx, [[.34, 0], [.62, 0], [.42, 1], [.14, 1]], '#1f6bd6');
    poly(ctx, [[.62, 0], [.82, 0], [.62, 1], [.42, 1]], '#2b9be3');
    return;
  }
  if (kind === 'sun') {
    disk(ctx, .53, .51, .21, cream);
    disk(ctx, .53, .51, .13, '#0c78b8');
    return;
  }
  if (kind === 'shield') {
    poly(ctx, [[.34, .30], [.70, .30], [.68, .60], [.52, .75], [.36, .60]], '#ffb500');
    return;
  }
  if (kind === 'dhl') {
    poly(ctx, [[.20, .46], [.84, .34], [.78, .54], [.14, .66]], '#d40511');
    return;
  }
  const mark = kind === 'bird' ? '#e3bb64' : kind === 'redBird' || kind === 'oryx' ? '#9a254a' : cream;
  if (kind) poly(ctx, [[.24, .58], [.32, .50], [.69, .33], [.76, .42], [.60, .52], [.41, .58], [.63, .63]], mark);
}
