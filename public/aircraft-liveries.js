// Representative fleet paint, redrawn in TinyMel. The individual markings
// below describe known airframes separately from the operator's fleet paint.
const white = '#f9f8ef';
const qantas = {
  // https://news.qantas.com/media-releases/2016/flying-kangaroo-receives-an-update-as-qantas-prepares-to-welcome-dreamliner
  scheme: 'qantas', body: white, belly: white, tail: '#d71920', rear: '#d71920',
  tip: '#d71920', accent: '#b5b8ba', ink: '#393a3c', badge: 'kangaroo', titleAt: .27, titleSize: .26,
};
const liveries = {
  QFA: { ...qantas, title: 'QANTAS' },
  QLK: { ...qantas, title: 'QANTASLINK', wordmark: 'QantasLink', titleSize: .31 },
  // https://www.airbus.com/sites/g/files/jlcbta136/files/2022-07/EN_Jetstar%20Airways%20takes%20delivery%20of%20first%20A321neo.pdf
  JST: { title: 'Jetstar', scheme: 'jetstar', body: '#c4c8cb', belly: '#ec641f', tail: '#ec641f',
    rear: '#ec641f', engine: '#c4c8cb', engineBelly: '#eb631e', ink: '#24242b', accent: '#f16b23',
    tip: '#ed6723', badge: 'jetstar',
    titleAt: .29, titleSize: .36 },
  // https://www.virginaustralia.com/us/en/travel-info/flying-with-us/our-fleet/
  VOZ: { title: 'Virgin Australia', scheme: 'virgin', body: white, belly: '#e6e8e9', tail: '#c71544',
    tip: '#c71544', ink: '#bf1745', accent: '#c71544', accent2: '#721744', badge: 'virgin', titleSize: .37 },
  REX: { title: 'rex', body: white, tail: '#25366b', engine: '#243b79', ink: '#35467a', badge: 'rex' },
  ANZ: { title: 'AIR NEW ZEALAND', scheme: 'airNewZealand', body: white, belly: '#edf0ed', tail: '#18191c',
    rear: '#18191c', accent: white, engine: white, tip: '#18191c', ink: '#202124', badge: 'koru', titleSize: .32 },
  // https://www.airbus.com/sites/g/files/jlcbta136/files/09ca62b23488d3be10eb6f75297629fa_EN-First-ULR-A350XWB-Rolls-Out.pdf
  SIA: { title: 'SINGAPORE AIRLINES', scheme: 'singapore', body: white, belly: '#f0f0eb', tail: '#172b4f',
    stripe: ['#1c3158', '#c6923c'], ink: '#1c3158', accent: '#c6923c', badge: 'singaporeBird', titleAt: .31,
    titleSize: .40, titleHeight: .19 },
  // https://www.emirates.com/media-centre/emirates-unveils-new-signature-livery-for-its-fleet/
  UAE: { title: 'Emirates', scheme: 'emirates', body: white, belly: white, tail: white, engine: white,
    ink: '#a37635', accent: '#c41c2a', accent2: '#00843d', tip: '#c41c2a', badge: 'flag', titleAt: .29,
    titleSize: .39, titleHeight: .18, subtitle: 'الإمارات' },
  // https://www.cathaypacific.com/cx/en_GB/inspiration/cathay-stories/how-cathay-pacific-refreshed-its-aircraft-livery.html
  CPA: { title: 'CATHAY PACIFIC', scheme: 'cathay', body: '#f4f6f3', belly: '#d7dedd', tail: '#006663',
    stripe: ['#bcc7c5'], accent: '#006663', ink: '#006663', tip: '#00716a', badge: 'brushwing', titleSize: .33 },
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
  ETD: { title: 'ETIHAD', scheme: 'etihad', body: '#f2eee3', belly: '#e3dbca', tail: '#c5a981',
    rear: '#dbc6a4', ink: '#927043', accent: '#ad8154', accent2: '#e3d0ae', tip: '#b29970', badge: 'facets',
    titleSize: .33, subtitle: 'الاتحاد' },
  QTR: { title: 'QATAR', scheme: 'qatar', body: '#dce0df', belly: '#f3f3ee', tail: '#dce0df',
    ink: '#721b45', accent: '#751d49', engine: '#dce0df', tip: '#721b45', badge: 'oryx', titleSize: .44,
    titleAt: .31, titleHeight: .24, subtitle: 'القطرية' },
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
  NWK: { ...qantas, title: 'QANTASLINK', wordmark: 'QantasLink', titleSize: .31 },
  EFA: { ...qantas, title: 'QANTAS FREIGHT', wordmark: 'Qantas Freight', titleSize: .32 },
  TFX: { title: 'TEAM GLOBAL', body: '#e9ebea', tail: '#0b785c', stripe: ['#0b785c'], ink: '#0b785c', badge: 'ribbon' },
  PFY: { title: 'Pel-Air', body: white, tail: '#1c3a62', stripe: ['#2c5a8a'], ink: '#1c3a62', badge: 'ribbon' },
  FDX: { title: 'FedEx', body: white, tail: '#4d148c', ink: '#4d148c', badge: 'fedex' },
  UPS: { title: 'UPS', body: white, tail: '#351c15', rear: '#351c15', engine: '#351c15', ink: '#351c15', badge: 'shield' },
  DHL: { title: 'DHL', body: '#f7c72c', tail: '#f7c72c', rear: '#d40511', engine: '#f7c72c', ink: '#d40511', badge: 'dhl' },
  // https://www.vhba.vic.gov.au/sites/default/files/2021-07/VHBA-Helicopter-and-medical-transport-landing-sites-planning-and-development-guidelines-June2021.pdf#page=1
  AMV: { title: 'AMBULANCE', scheme: 'ambulance', body: white, belly: '#20375f', tail: '#e84431',
    rear: '#20375f', ink: '#214570', accent: '#eb4334', accent2: '#5390bd', regInk: white, badge: 'cross' },
  RFD: { title: 'RFDS', body: white, tail: '#1a4278', stripe: ['#c42636'], ink: '#1a4278', badge: 'cross' },
  // https://www.police.vic.gov.au/specialist-areas
  POL: { title: 'POLICE', scheme: 'police', body: white, belly: '#172943', tail: '#172943',
    rear: '#172943', ink: '#172943', accent: '#2d6198', regInk: white, badge: 'policeChecks' },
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
  ['air new zealand', 'ANZ'], ['singapore airlines', 'SIA'], ['cathay pacific', 'CPA'],
  ['etihad airways', 'ETD'], ['qatar airways', 'QTR'],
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
// https://boeing.mediaroom.com/2013-10-07-Boeing-Jetstar-celebrate-delivery-of-first-787-Dreamliner-for-Australia
const jetstarDreamliner = {
  ...liveries.JST, mark: 'jetstarDreamliner', belly: '#e55328', rear: '#c4c8cb', tail: '#c4c8cb',
  engineBelly: null, tip: '#c4c8cb', badge: 'jetstarSilver',
};
const allBlack = {
  ...liveries.ANZ, scheme: 'allBlack', body: '#191a1d', belly: '#191a1d', engine: '#191a1d',
  ink: white, regInk: white,
};
const ambulanceHelicopter = { ...liveries.AMV, airframe: 'A139' };
const policeHelicopter = { ...liveries.POL, airframe: 'A139' };
const registrationPaint = new Map([
  // https://www.flightradar24.com/data/aircraft/zk-nze
  // https://flightcatcherpro.com/en/special-liveries/all-black-zk-okq
  ['ZK-NZE', { ...allBlack, airframe: 'B789' }],
  ['ZK-OKQ', { ...allBlack, airframe: 'B77W' }],
  // https://www.emirates.com/media-centre/emirates-unveils-a-striking-new-uae-flag-livery-on-its-a380/
  ['A6-EVG', { ...liveries.UAE, mark: 'uaeFlag', airframe: 'A388' }],
  // https://www.helis.com/database/gps/YAFD/tracking
  ...['VH-YXF', 'VH-YXG', 'VH-YXH', 'VH-YXI', 'VH-YXJ', 'VH-YXK'].map((reg) => [reg, ambulanceHelicopter]),
  ...['VH-PVO', 'VH-PVQ', 'VH-PVR'].map((reg) => [reg, policeHelicopter]),
].map(([registration, paint]) => [registration.replace('-', ''), { ...paint, registration }]));

export function airlinePaint(aircraft) {
  const registration = String(aircraft.reg || aircraft.registration || '').toUpperCase().replace(/[\s-]/g, '');
  const registered = registrationPaint.get(registration);
  if (registered) return registered;

  const flight = String(aircraft.flight ?? '').trim().toUpperCase();
  const type = String(aircraft.type ?? '').trim().toUpperCase();
  const category = String(aircraft.category ?? '').trim().toUpperCase();
  // Melbourne HEMS and Air Wing flights can be missing registration and type.
  // Their agencies also fly fixed-wing aircraft under other callsigns.
  if (!type || type === 'A139' || type === 'AW139' || category === 'A7') {
    if (/^(?:HM|RHD)0?[1-5]$/.test(flight)) return ambulanceHelicopter;
    if (/^POL0?3[0-2]$/.test(flight)) return policeHelicopter;
  }

  const operator = String(aircraft.operator ?? '').trim().toLowerCase();
  const prefix = flight.match(/^([A-Z]{2,3}|[A-Z][0-9]|[0-9][A-Z])(?=\d)/)?.[1];
  const byCallsign = liveries[aliases[prefix] ?? prefix];
  let paint = byCallsign;
  if (operator) {
    const code = operatorCodes.get(operator) ?? sortedOperatorKeys.find(([key]) => operator.includes(key))?.[1];
    const byOperator = liveries[code] ?? liveries[operator.toUpperCase()]
      ?? Object.values(liveries).find(({ title }) => title.toLowerCase() === operator);
    // Most Alliance E190s assigned to Qantas carry QantasLink fleet paint.
    if (type === 'E190' && byOperator === liveries.UTY && byCallsign === liveries.QFA) return liveries.QLK;
    paint = byOperator ?? byCallsign;
  }
  if (paint === liveries.JST && type === 'B788') return jetstarDreamliner;
  return paint ?? neutral;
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

function star(ctx, x, y, size, color) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = i * Math.PI / 5 - Math.PI / 2;
    const radius = i % 2 ? size * .46 : size;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });
  poly(ctx, points, color);
}

// Painted shapes are drawn in the plane of the tail fin, with the geometry
// clipping the design to the fin outline.
export function paintTailBadge(ctx, kind, mirror) {
  const cream = '#fff9ed';
  if (kind === 'flag') {
    ctx.save();
    if (mirror) { ctx.translate(1, 0); ctx.scale(-1, 1); }
    poly(ctx, [[.28, 0], [1, 0], [1, .30], [.84, .37], [.62, .39], [.44, .43], [.22, .57]], '#00833d');
    poly(ctx, [[.17, .74], [.43, .62], [.67, .61], [1, .50], [1, .78], [.73, .83], [.43, .82], [.10, .94]], '#202124');
    poly(ctx, [[.30, 0], [.54, 0], [.47, .22], [.35, .54], [.25, 1], [0, 1]], '#cc1f30');
    ctx.restore();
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
    star(ctx, .50, .50, .28, '#263039');
    return;
  }
  if (kind === 'jetstar' || kind === 'jetstarSilver') {
    const silver = kind === 'jetstarSilver';
    star(ctx, mirror ? .35 : .65, .30, .23, silver ? '#ee6026' : cream);
    ctx.save();
    ctx.translate(mirror ? .65 : .37, .75);
    ctx.rotate(mirror ? .59 : -.59);
    ctx.fillStyle = '#24242b';
    ctx.font = 'bold .42px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Jet', 0, 0, .65);
    ctx.restore();
    return;
  }
  if (kind === 'policeChecks') {
    ctx.fillStyle = cream;
    for (let row = 0; row < 2; row++) for (let col = 0; col < 9; col++) {
      if ((col + row) % 2 === 0) ctx.fillRect(.20 + col * .069, .33 + row * .117, .071, .120);
    }
    return;
  }
  if (kind === 'brushwing') {
    poly(ctx, [[.22, .65], [.28, .57], [.36, .55], [.47, .51], [.56, .43], [.69, .35], [.78, .37],
      [.67, .47], [.54, .54], [.44, .55], [.38, .60], [.49, .58], [.57, .59], [.46, .64], [.33, .68]], cream);
    return;
  }
  if (kind === 'singaporeBird') {
    const gold = '#d9a646';
    poly(ctx, [[.31, .68], [.39, .66], [.52, .58], [.51, .46], [.64, .27], [.60, .43], [.59, .56],
      [.53, .66], [.42, .70]], gold);
    poly(ctx, [[.35, .73], [.52, .71], [.61, .60], [.66, .44], [.79, .34], [.76, .56], [.67, .67],
      [.57, .74], [.43, .76]], gold);
    poly(ctx, [[.44, .67], [.34, .65], [.34, .61], [.26, .62], [.33, .58], [.41, .60], [.50, .60]], gold);
    return;
  }
  if (kind === 'facets') {
    poly(ctx, [[0, .78], [.23, .46], [.52, .56], [.34, .92]], '#a5774d');
    poly(ctx, [[.22, .47], [.44, .07], [.52, .56]], '#d7ba92');
    poly(ctx, [[.44, .07], [.76, .21], [.52, .56]], '#e6dbca');
    poly(ctx, [[.52, .56], [.76, .21], [.93, .54], [.69, .70]], '#ae855b');
    poly(ctx, [[.34, .92], [.52, .56], [.69, .70], [.57, 1]], '#f3e7d4');
    poly(ctx, [[.69, .70], [.93, .54], [1, .98], [.79, .90]], '#8e613d');
    poly(ctx, [[.57, 1], [.69, .70], [.79, .90], [1, .98], [1, 1]], '#c19d70');
    return;
  }
  if (kind === 'oryx') {
    const maroon = '#751d49';
    poly(ctx, [[.28, .65], [.49, .59], [.52, .50], [.49, .44], [.62, .46], [.64, .51], [.71, .54],
      [.65, .60], [.58, .60], [.54, .65], [.46, .72], [.34, .73]], maroon);
    for (const [x, y] of [[.48, .53], [.54, .49]]) {
      ctx.strokeStyle = maroon;
      ctx.lineWidth = .035;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - .04, y - .16, x - .20, y - .22);
      ctx.stroke();
    }
    poly(ctx, [[.29, .77], [.41, .75], [.54, .68], [.47, .76], [.38, .80]], maroon);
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
  const mark = kind === 'bird' ? '#e3bb64' : kind === 'redBird' ? '#9a254a' : cream;
  if (kind) poly(ctx, [[.24, .58], [.32, .50], [.69, .33], [.76, .42], [.60, .52], [.41, .58], [.63, .63]], mark);
}
