// The affine projection keeps the airport, aircraft, and Leaflet interactions
// in the same coordinate system while giving the miniature an oblique view.
const YMML_LAT = -37.6733;
const YMML_LON = 144.8433;
const J2000_MS = 946728000000;
const DAY_MS = 86400000;

export function melbourneLighting(date = new Date()) {
  const rad = Math.PI / 180;
  const d = (date.getTime() - J2000_MS) / DAY_MS;
  const g = (357.529 + 0.98560028 * d) * rad;
  const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const sinDec = Math.sin(e) * Math.sin(L);
  const dec = Math.asin(sinDec);
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) * 15 * rad;
  const ha = gmst + YMML_LON * rad - ra;
  const sinAlt = Math.sin(YMML_LAT * rad) * sinDec + Math.cos(YMML_LAT * rad) * Math.cos(dec) * Math.cos(ha);
  const elevation = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / rad;
  if (elevation > 6) return 'day';
  if (elevation >= -6) return 'dusk';
  return 'night';
}

const PALETTES = {
  day: {
    isNight: false,
    land: {
      grass: '#b7c58a',
      meadow: '#c5ca91',
      farmland: '#ceca92',
      residential: '#c2bd99',
      industrial: '#c1bba6',
      commercial: '#ccc1a4',
      orchard: '#aeb780',
      construction: '#c8b387',
    },
    terrainGradient: ['#a5b97f', '#c0c88e', '#b1be88'],
    landStroke: '#65784645',
    airportFill: '#c8cf96',
    airportStroke: '#899b6f',
    airportGrain: ['#f2e9a854', '#87975355'],
    terrainGrain: ['#f2ebb444', '#68744833', '#f7f1cd55'],
    woodFill: '#98aa72',
    treeShadow: '#526b4555',
    treeBase: '#5d7a4f',
    treeMid: '#78935d',
    treeTop: '#8da36b',
    treeLeafDark: '#637d4f',
    treeLeafLight: '#879e65',
    treeTipDark: '#7d955c',
    treeTipLight: '#a3b375',
    treeHighlight: '#a4b77b',
    streamBank: '#76976e',
    river: '#61958d',
    stream: '#7da294',
    waterFill: '#75a49a',
    waterStroke: '#608a76',
    parkingFill: '#777e78',
    parkingStroke: '#b9bba8',
    parkingInferred: '#d0d0ba',
    parkingMapped: '#e1dfca',
    textures: {
      apron: ['#b9a792', ['#e5d4ae35', '#645f582b', '#e7e1d45c'], '#3c403843'],
      taxiway: ['#50585d', ['#b0b1a029', '#3d474733', '#82868529'], '#353d3440'],
      road: ['#535c62', ['#cecac426', '#323d402a', '#82868529'], '#353d3422'],
      runway: ['#434f4d', ['#b0ada144', '#18261f55', '#666f6860'], '#202a2b66'],
      roof: ['#d6dcd1', ['#84988d30', '#f5f4e766', '#a0b3a83d'], '#62746b30'],
    },
    roadFallback: '#747c70',
    roadBridgeShadow: '#28373465',
    pierFill: '#7a8173',
    pierHighlight: '#c2c5b4',
    roadEdgeRaised: '#91968c',
    roadEdgeGround: '#a5a38a',
    roadPath: '#c1beaa',
    roadAisle: '#747a78',
    roadCovered: '#58605f',
    crossing: '#eeeddf',
    laneEdgeRaised: '#d6d4c5',
    laneEdgeGround: '#cbd0c3',
    laneDash: '#e4e4d8',
    streetLight: null,
    buildingShadow: '#37453540',
    wallLit: '#a0a594',
    wallShade: '#687771',
    windowSill: '#385a68',
    windowGlass: '#7198a5',
    roofs: ['#e1d7b8', '#cba58a', '#c8ceba', '#d9ddce', '#aab5a8'],
    roofFallback: '#e2e7d6',
    roofStroke: '#6d796663',
    roofStripe: '#52625a30',
    hangarRoof: '#cbd1c0',
    terminalRib: '#7f9c8b45',
    terminalUnitShadow: '#5c756d4d',
    terminalUnit: '#819a92',
    terminalUnitTop: '#e4eadb',
    apronFallback: '#adb09d',
    apronStroke: '#969782',
    taxiShoulder: '#8f937c',
    taxiEdge: '#414c49',
    taxiFallback: '#626c64',
    taxiShoulderLine: '#bdad7338',
    taxiCentreBg: '#263632',
    taxiCentreLine: '#dfb84e',
    lampHaloAlpha: '26',
    lampOuterAlpha: null,
    lampCore: '#f6ffef',
    lampScale: 1,
    taxiCentreLamp: '#65d8a1',
    taxiEdgeLamp: '#78b6ec',
    holdingBar: '#ffd06a',
    standLead: '#e7be62',
    standStopBg: '#a14b48c7',
    standStopText: '#d5c7ad',
    standClearance: '#e9ead566',
    standHatch: '#e9ead57e',
    standBar: '#f7dfa2',
    standFlood: null,
    stopway: '#626961',
    runwayShoulder: '#8a926d',
    runwayEdgeStripe: '#e0d7aa',
    runwayFallback: '#464f48',
    runwayCentreLine: '#e2e2d4',
    runwayEdgeLine: '#f1ead188',
    runwayEdgeLamp: '#e8dcae',
    runwayThreshold: '#fff2cd',
    runwayTouchdownShade: '#16282748',
    runwayTouchdownMark: '#f1eed7',
    runwayEndLamp: null,
    approachMount: '#65756c',
    approachLamp: '#fff1ad',
    wetPavement: ['#293c4884', '#d6e7e5'],
    bridgeShadow: '#34443b64',
    bridgeUnder: '#576970',
    bridgeDeck: '#cdd4d0',
    bridgeStroke: '#495c61',
    bridgeRail: '#e6e7da',
    bridgeJoint: '#80918e7d',
    bridgePost: '#647376',
    bridgeFoot: '#485959',
    bridgeCapShadow: '#34443b68',
    bridgeCapUnder: '#62767a',
    bridgeCap: '#c7d1cb',
    bridgeCapInner: '#96a9a7',
    towerShadow: '#5e6d4c8c',
    towerShaft: '#d3d8c7',
    towerHighlight: '#9cae9c',
    towerPodUnder: '#4f716c',
    towerPodCab: '#d4e2d2',
    towerBeacon: '#b46a43',
    towerBeaconGlow: null,
    terminalLabel: '#28423b',
    gateDot: '#f6df91',
    gateLabel: '#594726',
    labelStroke: '#f8f1d8',
  },
  dusk: {
    isNight: true,
    land: {
      grass: '#6e7e5b',
      meadow: '#78845f',
      farmland: '#828261',
      residential: '#7c7864',
      industrial: '#76736a',
      commercial: '#837967',
      orchard: '#657452',
      construction: '#83755a',
    },
    terrainGradient: ['#5f7254', '#757f5d', '#687658'],
    landStroke: '#38462c55',
    airportFill: '#7a8461',
    airportStroke: '#505e44',
    airportGrain: ['#d9c27a38', '#424e2f44'],
    terrainGrain: ['#e0c78330', '#39422b33', '#ede0b538'],
    woodFill: '#5a6b48',
    treeShadow: '#24312466',
    treeBase: '#3c5238',
    treeMid: '#4f6845',
    treeTop: '#637a51',
    treeLeafDark: '#41573b',
    treeLeafLight: '#5f764b',
    treeTipDark: '#556c46',
    treeTipLight: '#7a8c57',
    treeHighlight: '#7c8f5e',
    streamBank: '#4c654d',
    river: '#436968',
    stream: '#52736f',
    waterFill: '#4d7370',
    waterStroke: '#3d5c52',
    parkingFill: '#4b5253',
    parkingStroke: '#7f8377',
    parkingInferred: '#9a9c8b',
    parkingMapped: '#b4b39f',
    textures: {
      apron: ['#786e63', ['#cdb68e28', '#3c393638', '#d4c9b836'], '#25282450'],
      taxiway: ['#363e43', ['#8c908422', '#232b2c3c', '#5e646624'], '#1e24214d'],
      road: ['#394147', ['#a5a29c20', '#1d242736', '#5e646624'], '#1e24212e'],
      runway: ['#2d3636', ['#8e8b8136', '#111a165a', '#48504c52'], '#141c1d70'],
      roof: ['#8d958e', ['#57665f30', '#c7cab944', '#6b7b723d'], '#3b484238'],
    },
    roadFallback: '#48504b',
    roadBridgeShadow: '#18212475',
    pierFill: '#4f5652',
    pierHighlight: '#83877b',
    roadEdgeRaised: '#5c625e',
    roadEdgeGround: '#6b6c5f',
    roadPath: '#7e7d71',
    roadAisle: '#4a5050',
    roadCovered: '#3b4244',
    crossing: '#bebea9',
    laneEdgeRaised: '#9d9c8e',
    laneEdgeGround: '#8d9286',
    laneDash: '#b0b1a4',
    streetLight: '#ffcb7a',
    buildingShadow: '#1e242c5c',
    wallLit: '#7e7a6d',
    wallShade: '#424b52',
    windowSill: '#4e483c',
    windowGlass: '#f4c76c',
    roofs: ['#97927e', '#8c7464', '#848b7e', '#92988c', '#737d75'],
    roofFallback: '#949c91',
    roofStroke: '#3f4a4070',
    roofStripe: '#2e3a3638',
    hangarRoof: '#848b80',
    terminalRib: '#53685e52',
    terminalUnitShadow: '#34444255',
    terminalUnit: '#566966',
    terminalUnitTop: '#9ca799',
    apronFallback: '#6d7066',
    apronStroke: '#5d6055',
    taxiShoulder: '#5d6255',
    taxiEdge: '#2b3433',
    taxiFallback: '#3d4542',
    taxiShoulderLine: '#a1905b40',
    taxiCentreBg: '#1c2624',
    taxiCentreLine: '#cca546',
    lampHaloAlpha: '48',
    lampOuterAlpha: '1d',
    lampCore: '#fff9e6',
    lampScale: 1.28,
    taxiCentreLamp: '#4ceba0',
    taxiEdgeLamp: '#5aaeff',
    holdingBar: '#ffca59',
    standLead: '#d4ab4f',
    standStopBg: '#853c3bd4',
    standStopText: '#d6c6aa',
    standClearance: '#d4d5bf66',
    standHatch: '#d4d5bf7e',
    standBar: '#efd28f',
    standFlood: '#ffca78',
    stopway: '#424944',
    runwayShoulder: '#5b634b',
    runwayEdgeStripe: '#bdb48d',
    runwayFallback: '#303834',
    runwayCentreLine: '#d6d7c7',
    runwayEdgeLine: '#e8deb888',
    runwayEdgeLamp: '#ffeaa8',
    runwayThreshold: '#f5e6bb',
    runwayTouchdownShade: '#101d1d55',
    runwayTouchdownMark: '#dddac0',
    runwayEndLamp: '#5df09b',
    approachMount: '#424e48',
    approachLamp: '#ffeb94',
    wetPavement: ['#1c263981', '#a5adc8'],
    bridgeShadow: '#1b242970',
    bridgeUnder: '#3d4a50',
    bridgeDeck: '#8f9796',
    bridgeStroke: '#2e3c40',
    bridgeRail: '#b4b8ac',
    bridgeJoint: '#56646380',
    bridgePost: '#424e52',
    bridgeFoot: '#303c3d',
    bridgeCapShadow: '#1b242970',
    bridgeCapUnder: '#455458',
    bridgeCap: '#8a9490',
    bridgeCapInner: '#657574',
    towerShadow: '#232c298c',
    towerShaft: '#949b90',
    towerHighlight: '#6b7b6e',
    towerPodUnder: '#3b5452',
    towerPodCab: '#f6d687',
    towerBeacon: '#ff6452',
    towerBeaconGlow: '#ff5240',
    terminalLabel: '#e9f0df',
    gateDot: '#ffd97a',
    gateLabel: '#ffe8ad',
    labelStroke: '#202b28',
  },
  night: {
    isNight: true,
    land: {
      grass: '#26342c',
      meadow: '#2a382f',
      farmland: '#2d372d',
      residential: '#2b3135',
      industrial: '#282d33',
      commercial: '#2e3139',
      orchard: '#233128',
      construction: '#33312b',
    },
    terrainGradient: ['#1f2c27', '#29372e', '#222f2b'],
    landStroke: '#141e1a66',
    airportFill: '#29382e',
    airportStroke: '#384c3d',
    airportGrain: ['#52695533', '#141c1755'],
    terrainGrain: ['#485e4c2a', '#121a1644', '#5c705e28'],
    woodFill: '#1e2c23',
    treeShadow: '#0d141377',
    treeBase: '#19291e',
    treeMid: '#213426',
    treeTop: '#2b402f',
    treeLeafDark: '#1b2c20',
    treeLeafLight: '#283d2c',
    treeTipDark: '#233627',
    treeTipLight: '#314734',
    treeHighlight: '#364d38',
    streamBank: '#1c312b',
    river: '#1a3840',
    stream: '#214046',
    waterFill: '#1b3841',
    waterStroke: '#284a4d',
    parkingFill: '#22282d',
    parkingStroke: '#3e474d',
    parkingInferred: '#4d575b',
    parkingMapped: '#5f6869',
    textures: {
      apron: ['#2c3034', ['#4f535524', '#16191c48', '#686b6822'], '#15181a66'],
      taxiway: ['#1a2024', ['#40474b1c', '#0e121448', '#2d333624'], '#0c101260'],
      road: ['#1c2227', ['#42494d18', '#0e131644', '#2d333620'], '#0c101244'],
      runway: ['#14191c', ['#3f444428', '#090c0e60', '#23292a48'], '#0a0e0f77'],
      roof: ['#374247', ['#242c3040', '#58676d35', '#2e383c40'], '#1b222648'],
    },
    roadFallback: '#21272b',
    roadBridgeShadow: '#090e1288',
    pierFill: '#252c31',
    pierHighlight: '#414c52',
    roadEdgeRaised: '#343c41',
    roadEdgeGround: '#32383b',
    roadPath: '#3a4142',
    roadAisle: '#242a2e',
    roadCovered: '#1a2024',
    crossing: '#6d726a',
    laneEdgeRaised: '#585f61',
    laneEdgeGround: '#4a5253',
    laneDash: '#6b726f',
    streetLight: '#ffbe66',
    buildingShadow: '#0a0f1477',
    wallLit: '#3a434c',
    wallShade: '#20262e',
    windowSill: '#2c3033',
    windowGlass: '#ffd372',
    roofs: ['#394246', '#3d393c', '#364041', '#3b4447', '#30393c'],
    roofFallback: '#364146',
    roofStroke: '#1a222680',
    roofStripe: '#1c242855',
    hangarRoof: '#353e41',
    terminalRib: '#232c3066',
    terminalUnitShadow: '#161d2066',
    terminalUnit: '#2b363a',
    terminalUnitTop: '#4c5b5e',
    apronFallback: '#2b2f33',
    apronStroke: '#3c4244',
    taxiShoulder: '#2b3332',
    taxiEdge: '#151c1d',
    taxiFallback: '#1c2225',
    taxiShoulderLine: '#7a6f4744',
    taxiCentreBg: '#101718',
    taxiCentreLine: '#9e8438',
    lampHaloAlpha: '66',
    lampOuterAlpha: '24',
    lampCore: '#ffffff',
    lampScale: 1.5,
    taxiCentreLamp: '#47f5a3',
    taxiEdgeLamp: '#56b4ff',
    holdingBar: '#ffcf54',
    standLead: '#b89643',
    standStopBg: '#7a3132e0',
    standStopText: '#ffe2ad',
    standClearance: '#9fa69455',
    standHatch: '#9fa69466',
    standBar: '#e6c675',
    standFlood: '#ffca72',
    stopway: '#202626',
    runwayShoulder: '#28312b',
    runwayEdgeStripe: '#8f8b70',
    runwayFallback: '#161b1d',
    runwayCentreLine: '#b8bdb2',
    runwayEdgeLine: '#d1cbac66',
    runwayEdgeLamp: '#fff4c2',
    runwayThreshold: '#d9d3b4',
    runwayTouchdownShade: '#08101066',
    runwayTouchdownMark: '#b6b8a8',
    runwayEndLamp: '#4cf58e',
    approachMount: '#242d2b',
    approachLamp: '#fff1ad',
    wetPavement: ['#0e1b2aa1', '#728fb0'],
    bridgeShadow: '#0a101480',
    bridgeUnder: '#242f35',
    bridgeDeck: '#495559',
    bridgeStroke: '#1b2428',
    bridgeRail: '#697677',
    bridgeJoint: '#313d4088',
    bridgePost: '#283236',
    bridgeFoot: '#1b2326',
    bridgeCapShadow: '#0a101480',
    bridgeCapUnder: '#2a363b',
    bridgeCap: '#465255',
    bridgeCapInner: '#364446',
    towerShadow: '#0c121499',
    towerShaft: '#475355',
    towerHighlight: '#364244',
    towerPodUnder: '#26383a',
    towerPodCab: '#ffe082',
    towerBeacon: '#ff5242',
    towerBeaconGlow: '#ff4232',
    terminalLabel: '#eef5e4',
    gateDot: '#ffd56b',
    gateLabel: '#ffebb0',
    labelStroke: '#12191c',
  },
};

const ANGLE = -23 * Math.PI / 180;
const PITCH_SCALE = 0.73;
const COS = Math.cos(ANGLE);
const SIN = Math.sin(ANGLE);
const DRAWING_ZOOM = 16;
// How long to wait before re-requesting scene-detail.json after a failed fetch, and
// how many attempts to make before leaving the markings off until the next interaction.
const DETAIL_RETRY_MS = 15000;
const DETAIL_RETRY_MAX = 3;
const METRE = 2 ** DRAWING_ZOOM * 256 / (40075016.69 * Math.cos(37.67 * Math.PI / 180));
const GRAIN_DETAIL_DENSITY = 2;
const HANGAR_RISE = 6;
const BRIDGE_RISE = 3.4;
const BRIDGE_UNDER_RISE = BRIDGE_RISE - .72;
const BRIDGE_UNDER_WIDTH = 2.75;
const OCCLUSION_CELL_SIZE = 96;

const buildingRise = (height) => height * METRE * PITCH_SCALE;

function variation(x, y) {
  const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function grainTile(colors, detail) {
  const pitch = 11;
  const size = 12 * pitch;
  const density = detail ? GRAIN_DETAIL_DENSITY : 1;
  const tile = document.createElement('canvas');
  tile.width = tile.height = size * density;
  const ctx = tile.getContext('2d');
  ctx.scale(density, density);

  for (let y = 0; y < size; y += pitch) {
    for (let x = 0; x < size; x += pitch) {
      const noise = variation(x, y);
      const markX = x + noise * 8;
      const markY = y + variation(y, x) * 8;
      ctx.fillStyle = colors[Math.floor(noise * colors.length)];
      ctx.fillRect(markX, markY, .44 + noise * .9, .36);
      if (detail) ctx.fillRect(markX + 2.2, markY + 2.4, .33 + noise * .5, .42);
    }
  }
  return tile;
}

function surfaceTile(base, variation, joints) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 96;
  const ctx = tile.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 96, 96);
  for (let i = 0; i < 880; i++) {
    const x = (i * 61 + (i % 83) * 17) % 96;
    const y = (i * 73 + Math.floor(i / 11) * 9) % 96;
    ctx.fillStyle = variation[i % variation.length];
    ctx.fillRect(x, y, i % 13 === 0 ? 2 : 1, 1);
  }
  ctx.fillStyle = joints;
  ctx.fillRect(0, 0, 96, 0.5);
  ctx.fillRect(0, 48, 96, 0.4);
  ctx.fillRect(48, 0, 0.5, 48);
  ctx.fillRect(0, 48, 0.5, 48);
  return tile;
}

const pavementTiles = new Map();
function pavementTile(kind, palette) {
  const wet = kind === 'wet';
  const [coat, sky] = palette.wetPavement;
  const key = wet ? coat : `snow:${palette.isNight}`;
  if (pavementTiles.has(key)) return pavementTiles.get(key);
  const tile = document.createElement('canvas');
  const size = wet ? 224 : 128;
  tile.width = tile.height = size;
  const ctx = tile.getContext('2d');
  ctx.fillStyle = wet ? coat : palette.isNight ? '#a5baca8c' : '#e1eee094';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < (wet ? 44 : 33); i++) {
    const x = 15 + variation(i, 31) * (size - 30);
    const y = 4 + variation(i, 47) * (size - 8);
    const rx = (wet ? 11 : 3) + variation(i, 71) * (wet ? 39 : 12);
    const ry = 1 + variation(i, 51) * 7;
    const angle = variation(i, 28) * .24 - .37;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(1, ry / rx);
    const sheen = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    const colour = wet ? sky : '#f4ffee';
    sheen.addColorStop(0, `${colour}${wet ? (i % 4 ? '32' : '75') : '8a'}`);
    sheen.addColorStop(.5, `${colour}${wet ? '17' : '28'}`);
    sheen.addColorStop(1, `${colour}00`);
    ctx.fillStyle = sheen;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }
  pavementTiles.set(key, tile);
  return tile;
}

const reflectionSprites = new Map();
function reflectionSprite(colour) {
  if (reflectionSprites.has(colour)) return reflectionSprites.get(colour);
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // A soft wash surrounds the narrow reflection underneath the lamp.
  ctx.save();
  ctx.translate(24, 37);
  ctx.scale(1, 2.2);
  const spill = ctx.createRadialGradient(0, -5, 0, 0, 2, 23);
  spill.addColorStop(0, `${colour}8f`);
  spill.addColorStop(.35, `${colour}45`);
  spill.addColorStop(1, `${colour}00`);
  ctx.fillStyle = spill;
  ctx.fillRect(-24, -17, 48, 41);
  ctx.restore();

  const specular = ctx.createLinearGradient(0, 10, 0, 122);
  specular.addColorStop(0, `${colour}13`);
  specular.addColorStop(.09, `${colour}bf`);
  specular.addColorStop(.28, `${colour}72`);
  specular.addColorStop(.61, `${colour}32`);
  specular.addColorStop(1, `${colour}00`);
  ctx.fillStyle = specular;
  ctx.fill(new Path2D('M22 10 C18 19 16 29 19 49 L22 88 L25 122 L28 79 C28 56 31 36 28 25 L26 10Z'));

  // Water breaks the specular streak into small alternating bright and dark ripples.
  for (let i = 0; i < 23; i++) {
    const y = 18 + i * 4.5;
    const centre = 24 + (variation(i, 18) - .5) * 10;
    const half = 2 + variation(i, 83) * (8 + i * .13);
    const ripple = ctx.createLinearGradient(centre - half, y, centre + half, y);
    ripple.addColorStop(0, `${colour}00`);
    ripple.addColorStop(.49, colour);
    ripple.addColorStop(1, `${colour}00`);
    ctx.globalAlpha = (1 - i / 25) * (i % 3 ? .54 : .35);
    ctx.globalCompositeOperation = i % 3 ? 'source-over' : 'destination-out';
    ctx.fillStyle = ripple;
    ctx.fillRect(centre - half, y, half * 2, 1.1 + variation(i, 23) * 2.4);
  }
  reflectionSprites.set(colour, canvas);
  return canvas;
}

export function pixelsPerMetre(zoom) {
  return METRE * 2 ** (zoom - DRAWING_ZOOM);
}

export function miniatureProjection(L) {
  const mercator = L.CRS.EPSG3857;
  const origin = mercator.project(L.latLng(-37.67, 144.84));
  return L.extend({}, mercator, {
    projection: {
      bounds: mercator.projection.bounds,
      project(latlng) {
        const { x, y } = mercator.project(latlng).subtract(origin);
        return L.point(x * COS - y * SIN, (x * SIN + y * COS) * PITCH_SCALE).add(origin);
      },
      unproject(point) {
        const { x, y } = point.subtract(origin);
        return mercator.unproject(L.point(x * COS + y / PITCH_SCALE * SIN, -x * SIN + y / PITCH_SCALE * COS).add(origin));
      },
    },
  });
}

export function miniatureHeading(track) {
  const heading = track * Math.PI / 180 - ANGLE;
  return Math.atan2(Math.sin(heading), Math.cos(heading) * PITCH_SCALE) * 180 / Math.PI;
}

export function miniatureAircraftCamera(track) {
  return { heading: track - ANGLE * 180 / Math.PI, pitch: PITCH_SCALE };
}

function makePath(points, close = false) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  for (const point of points.slice(1)) path.lineTo(...point);
  if (close) path.closePath();
  return path;
}

function offsetLine(line, distance, height = 0) {
  return line.map(([x, y], index) => {
    const before = line[Math.max(0, index - 1)];
    const after = line[Math.min(line.length - 1, index + 1)];
    const dx = after[0] - before[0];
    const dy = (after[1] - before[1]) / PITCH_SCALE;
    const length = Math.hypot(dx, dy) || 1;
    return [x - distance * dy / length, y + distance * dx * PITCH_SCALE / length - height];
  });
}

function stripOutline(line, width, height = 0) {
  return [...offsetLine(line, width / 2, height), ...offsetLine(line, -width / 2, height).reverse()];
}

function ordinaryBuildingRise(height, ring) {
  return height > 0 ? buildingRise(height) : 1.8 + variation(...ring[0]) * 2.1;
}

function foregroundRing(ring, depth) {
  const front = [];
  let [x, y] = ring.at(-1);
  for (const [nextX, nextY] of ring) {
    if ((y >= depth) !== (nextY >= depth)) {
      front.push([x + (nextX - x) * (depth - y) / (nextY - y), depth]);
    }
    if (nextY >= depth) front.push([nextX, nextY]);
    x = nextX;
    y = nextY;
  }
  return front;
}

function appendOccluder(path, points) {
  let area = 0;
  let [x, y] = points.at(-1);
  for (const [nextX, nextY] of points) {
    area += x * nextY - nextX * y;
    x = nextX;
    y = nextY;
  }
  if (Math.abs(area) < .001) return;
  // Keep roof and wall winding consistent so overlaps fill instead of cutting holes.
  if (area < 0) points.reverse();
  path.addPath(makePath(points, true));
}

function makeOcclusionIndex(L, scene, points) {
  const grid = new Map();
  const cell = (n) => Math.floor(n / OCCLUSION_CELL_SIZE);

  function visit(bounds, visitCell) {
    for (let x = cell(bounds.min.x); x <= cell(bounds.max.x); x++) {
      for (let y = cell(bounds.min.y); y <= cell(bounds.max.y); y++) visitCell(`${x},${y}`);
    }
  }

  function index(ring, top, bottom = 0) {
    if (ring.length < 3 || top <= bottom) return;
    const base = L.bounds(ring);
    const bounds = L.bounds([base.min.x, base.min.y - top], [base.max.x, base.max.y - bottom]);
    const entry = { ring, top, bottom, base, bounds, depth: base.max.y };
    visit(bounds, (key) => {
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(entry);
    });
  }

  for (const [, height, coords] of scene.terminals) index(points(coords), buildingRise(height));
  for (const coords of scene.hangars) index(points(coords), HANGAR_RISE);
  for (const [height, , coords] of scene.buildings) {
    const ring = points(coords);
    index(ring, ordinaryBuildingRise(height, ring));
  }
  for (const coords of scene.bridges) {
    index(stripOutline(points(coords), BRIDGE_UNDER_WIDTH), BRIDGE_RISE, BRIDGE_UNDER_RISE);
  }

  function nearby(bounds) {
    const candidates = new Set();
    visit(bounds, (key) => {
      for (const entry of grid.get(key) ?? []) candidates.add(entry);
    });
    return candidates;
  }

  function mask(anchor, width) {
    const half = width / 2;
    const bounds = L.bounds(anchor.subtract([half, half]), anchor.add([half, half]));
    let path = null;
    for (const entry of nearby(bounds)) {
      if (entry.depth <= anchor.y || !bounds.intersects(entry.bounds)) continue;
      const front = foregroundRing(entry.ring, anchor.y);
      if (front.length < 3) continue;
      path ??= new Path2D();
      appendOccluder(path, front.map(([x, y]) => [x, y - entry.top]));
      let [x, y] = front.at(-1);
      for (const [nextX, nextY] of front) {
        // A concave footprint's clipping edges can span gaps between concourse arms.
        if (y !== anchor.y || nextY !== anchor.y) {
          appendOccluder(path, [[x, y - entry.bottom], [nextX, nextY - entry.bottom],
            [nextX, nextY - entry.top], [x, y - entry.top]]);
        }
        x = nextX;
        y = nextY;
      }
    }
    return path && { path, x: bounds.min.x, y: bounds.min.y, width };
  }

  function parkingFootprints(anchor, radius) {
    const span = radius * METRE;
    const bounds = L.bounds(anchor.subtract([span, span]), anchor.add([span, span]));
    const footprints = [];
    for (const entry of nearby(bounds)) {
      if (entry.bottom || !bounds.intersects(entry.base)) continue;
      footprints.push(entry.ring.map(([x, y]) => {
        // Undo the miniature rotation and tilt to get east and north metres.
        const screenX = (x - anchor.x) / METRE;
        const screenNorth = (anchor.y - y) / (METRE * PITCH_SCALE);
        return [screenX * COS + screenNorth * SIN, -screenX * SIN + screenNorth * COS];
      }));
    }
    return footprints;
  }

  return { mask, parkingFootprints };
}

export function makeAirportScene(L, airport, scene, crs, { initialTheme = 'day', loadDetail } = {}) {
  const [[south, west], [north, east]] = scene.bounds;
  const corners = [[north, west], [north, east], [south, east], [south, west]];
  const projected = (coords) => crs.latLngToPoint(L.latLng(coords), DRAWING_ZOOM);
  const origin = L.bounds(corners.map(projected)).min;
  const project = (coords) => {
    const point = projected(coords).subtract(origin);
    return [point.x, point.y];
  };
  const ground = corners.map(project);
  const coverage = L.bounds(ground);
  const boundsCache = new WeakMap();
  const pointsCache = new WeakMap();
  let parkingMarkings = scene.parkingMarkings ?? (scene.parkingSpaces ? [[corners, [], scene.parkingSpaces]] : null);
  let detailPromise = null;
  let detailRetries = 0;
  let detailTimer = 0;
  const parkingPaths = new WeakMap();
  const roadEnds = new Map();
  for (const [kind, , , , level, coords] of scene.roads) {
    if (kind === 'crossing') continue;
    for (const end of [coords[0], coords.at(-1)]) {
      const key = end.join(',');
      const other = roadEnds.get(key) ?? { level: 0, connections: 0 };
      roadEnds.set(key, { level: Math.max(level, other.level), connections: other.connections + 1 });
    }
  }
  for (const [kind, , , , level, coords] of scene.roads) {
    if (kind === 'crossing') continue;
    for (const coord of coords.slice(1, -1)) {
      const junction = roadEnds.get(coord.join(','));
      if (!junction) continue;
      junction.level = Math.max(junction.level, level);
      junction.connections += 2;
    }
  }
  const textureCache = new Map();
  function texturesFor(theme) {
    if (textureCache.has(theme)) return textureCache.get(theme);
    const palette = PALETTES[theme] ?? PALETTES.day;
    const set = {
      apron: surfaceTile(...palette.textures.apron),
      taxiway: surfaceTile(...palette.textures.taxiway),
      road: surfaceTile(...palette.textures.road),
      runway: surfaceTile(...palette.textures.runway),
      roof: surfaceTile(...palette.textures.roof),
      airportGrain: [false, true].map((detail) => grainTile(palette.airportGrain, detail)),
      terrainGrain: [false, true].map((detail) => grainTile(palette.terrainGrain, detail)),
    };
    textureCache.set(theme, set);
    return set;
  }

  function projectedPoints(coords) {
    if (!pointsCache.has(coords)) pointsCache.set(coords, coords.map(project));
    return pointsCache.get(coords);
  }

  const occlusion = makeOcclusionIndex(L, scene, projectedPoints);

  function touchesWindow(coords, window) {
    if (!boundsCache.has(coords)) boundsCache.set(coords, L.bounds(projectedPoints(coords)));
    return boundsCache.get(coords).intersects(window);
  }

  function parkingInView(visible) {
    if (!parkingMarkings) return [];
    const groups = [];
    for (const group of parkingMarkings) {
      const [bounds, inferred, mapped] = group;
      if (!visible(bounds)) continue;
      if (!parkingPaths.has(group)) {
        const bays = new Path2D();
        const outlines = new Path2D();
        for (const coords of inferred) bays.addPath(makePath(projectedPoints(coords)));
        for (const coords of mapped) outlines.addPath(makePath(projectedPoints(coords), true));
        parkingPaths.set(group, [bays, outlines]);
      }
      groups.push(parkingPaths.get(group));
    }
    return groups;
  }

  let currentTheme = PALETTES[initialTheme] ? initialTheme : 'day';
  let currentPavement = '';
  const overviews = new Map();

  // A failed detail fetch used to blank the markings for the rest of the session.
  // Retry while the detailed view is still open, without touching the map.
  function retryDetail(renderer) {
    detailTimer = 0;
    if (parkingMarkings !== null || !renderer._map || detailRetries >= DETAIL_RETRY_MAX) return;
    if (renderer._map.getZoomScale(renderer._zoom, DRAWING_ZOOM) > 1.1) {
      detailRetries += 1;
      ensureDetail(renderer);
    }
  }

  function ensureDetail(renderer) {
    if (parkingMarkings !== null || !loadDetail || detailPromise) return;
    detailPromise = Promise.resolve()
      .then(loadDetail)
      .then((data) => {
        detailRetries = 0;
        parkingMarkings = Array.isArray(data?.parkingMarkings) ? data.parkingMarkings : [];
        renderer._paintedView = null;
        if (renderer._map) renderer._update();
      })
      .catch(() => {
        // Leave parkingMarkings null so a later zoom or pan tries again.
        detailPromise = null;
        if (!detailTimer) detailTimer = setTimeout(() => retryDetail(renderer), DETAIL_RETRY_MS);
      });
  }
  const overviewScale = 0.34;
  function prepareOverview(theme = currentTheme) {
    if (overviews.has(theme)) return overviews.get(theme);
    const canvas = L.DomUtil.create('canvas', 'scene-canvas scene-overview leaflet-zoom-animated');
    const size = coverage.getSize();
    canvas.width = Math.ceil(size.x * overviewScale);
    canvas.height = Math.ceil(size.y * overviewScale);
    const ctx = canvas.getContext('2d');
    ctx.scale(overviewScale, overviewScale);
    paintScene(ctx, airport, scene, ground, coverage, overviewScale, project, {
      points: projectedPoints,
      visible: () => true,
      parkingInView,
    }, texturesFor(theme), roadEnds, PALETTES[theme], currentPavement);
    overviews.set(theme, canvas);
    return canvas;
  }

  // Leaflet positions and scales the renderer during drag and zoom. Redraw the
  // visible region at native resolution after movement instead of enlarging a bitmap.
  const SceneRenderer = L.Renderer.extend({
    aircraftOcclusion(markerPoint, zoom, pixelWidth) {
      const scale = crs.scale(zoom) / crs.scale(DRAWING_ZOOM);
      return occlusion.mask(markerPoint.divideBy(scale).subtract(origin), pixelWidth / scale);
    },

    parkingFootprints(coords, radius) {
      return occlusion.parkingFootprints(projected(coords).subtract(origin), radius);
    },

    _initContainer() {
      this._container = L.DomUtil.create('canvas', 'scene-canvas');
      this._ctx = this._container.getContext('2d');
      this._overview = prepareOverview(currentTheme);
      this.getPane().append(this._overview);
    },

    _destroyContainer() {
      this._container.remove();
      this._overview.remove();
      this._container = this._ctx = this._overview = null;
      this._paintedView = null;
    },

    setTheme(nextTheme) {
      if (!PALETTES[nextTheme] || nextTheme === currentTheme) return;
      currentTheme = nextTheme;
      this._refreshPaint();
    },

    setPavement(weather) {
      const pavement = weather === 'wet' || weather === 'snow' ? weather : '';
      if (pavement === currentPavement) return;
      currentPavement = pavement;
      overviews.clear();
      this._refreshPaint();
    },

    _refreshPaint() {
      this._paintedView = null;
      if (!this._map) return;
      const nextOverview = prepareOverview(currentTheme);
      if (this._overview !== nextOverview) {
        this._overview.replaceWith(nextOverview);
        this._overview = nextOverview;
        this._moveOverview(this._center ?? this._map.getCenter(), this._zoom ?? this._map.getZoom());
      }
      this._update();
    },

    _moveOverview(center, zoom) {
      const scale = this._map.getZoomScale(zoom, DRAWING_ZOOM);
      const position = origin.multiplyBy(scale).subtract(this._map._getNewPixelOrigin(center, zoom));
      L.DomUtil.setTransform(this._overview, position, scale / overviewScale);
    },

    _updateTransform(center, zoom) {
      L.Renderer.prototype._updateTransform.call(this, center, zoom);
      this._moveOverview(center, zoom);
    },

    _update() {
      if (this._map._animatingZoom && this._bounds) return;
      const size = this._map.getSize();
      const pixelOrigin = this._map.getPixelOrigin();
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const last = this._paintedView;
      if (last && last.density === density && last.zoom === this._map.getZoom()
        && last.size.equals(size) && last.origin.equals(pixelOrigin)) {
        // The canvas moves with Leaflet during a pan. Its padding already
        // covers small moves, so keep the existing paint until the user needs more.
        const viewport = L.bounds(this._map.containerPointToLayerPoint([0, 0]), this._map.containerPointToLayerPoint(size));
        if (this._bounds.contains(viewport)) return;
      }

      L.Renderer.prototype._update.call(this);
      this._moveOverview(this._center, this._zoom);
      const canvas = this._container;
      const { x: width, y: height } = this._bounds.getSize();
      L.DomUtil.setPosition(canvas, this._bounds.min);
      canvas.width = Math.ceil(width * density);
      canvas.height = Math.ceil(height * density);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      this._paintedView = { size, density, origin: pixelOrigin, zoom: this._zoom };

      const scale = this._map.getZoomScale(this._zoom, DRAWING_ZOOM);
      const corner = pixelOrigin.add(this._bounds.min).divideBy(scale).subtract(origin);
      const windowBounds = L.bounds(corner, corner.add(L.point(width / scale, height / scale)));
      if (!coverage.intersects(windowBounds)) return;
      const visible = L.bounds(
        L.point(Math.max(coverage.min.x, windowBounds.min.x), Math.max(coverage.min.y, windowBounds.min.y)),
        L.point(Math.min(coverage.max.x, windowBounds.max.x), Math.min(coverage.max.y, windowBounds.max.y)),
      );
      const padded = L.bounds(visible.min.subtract([100, 100]), visible.max.add([100, 100]));
      this._ctx.setTransform(scale * density, 0, 0, scale * density, -corner.x * scale * density, -corner.y * scale * density);
      paintScene(this._ctx, airport, scene, ground, visible, scale, project, {
        points: projectedPoints,
        visible: (coords) => touchesWindow(coords, padded),
        parkingInView,
      }, texturesFor(currentTheme), roadEnds, PALETTES[currentTheme], currentPavement);
      if (scale > 1.1 && parkingMarkings === null) ensureDetail(this);
    },
  });

  return new SceneRenderer({
    pane: 'scenery',
    padding: 0.22,
    attribution: 'Airport scenery © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  });
}

function paintScene(ctx, airport, scene, groundCorners, viewport, scale, project, geometry, textures, roadEnds, palette, pavement) {
  const { points, visible, parkingInView } = geometry;
  const metre = METRE;
  const detail = scale > 1.1;
  const surface = (kind, fallback) => detail ? ctx.createPattern(textures[kind], 'repeat') : fallback;
  const pavementFinish = pavement ? ctx.createPattern(pavementTile(pavement, palette), 'repeat') : null;
  const wetLights = pavement === 'wet' && palette.isNight;
  const groundLights = detail || (wetLights && scale >= .75);

  function grain(tiles) {
    const pattern = ctx.createPattern(tiles[Number(detail)], 'repeat');
    if (detail) pattern.setTransform(new DOMMatrix().scale(1 / GRAIN_DETAIL_DENSITY));
    return pattern;
  }

  function fill(path, color) {
    ctx.fillStyle = color;
    ctx.fill(path);
  }

  function stroke(path, color, width, dash = []) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke(path);
    ctx.setLineDash([]);
  }

  function dot(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function reflection(x, y, colour, width, length, angle = 0) {
    const ripple = variation(x, y);
    const mirror = reflectionSprite(colour);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + (ripple - .5) * .22);
    ctx.globalAlpha = .43 + ripple * .52;
    ctx.drawImage(mirror, -width / 2, -length * .12, width, length * (.64 + ripple * .50));
    ctx.restore();
  }

  function edgeReflection(x, y, dx, dy, side, colour, width, length) {
    // At pavement edges the nearby wet surface catches light from inward and below.
    const angle = Math.atan2(1.05 - dx * side * .5, dy * side * .5) - Math.PI / 2;
    reflection(x, y, colour, width, length, angle);
  }

  function lamp(x, y, color, strength) {
    const s = strength * palette.lampScale;
    if (palette.lampOuterAlpha) dot(x, y, s * 3.1, color + palette.lampOuterAlpha);
    dot(x, y, s * 1.95, color + palette.lampHaloAlpha);
    dot(x, y, s, color);
    dot(x - s * .18, y - s * .22, s * .37, palette.lampCore);
  }

  function tree(x, y, size) {
    dot(x + size * 0.55, y + size * 0.65, size * 1.05, palette.treeShadow);
    dot(x, y, size, palette.treeBase);
    dot(x - size * 0.27, y - size * 0.29, size * 0.72, palette.treeMid);
    dot(x - size * 0.43, y - size * 0.49, size * 0.35, palette.treeTop);
    if (detail) {
      const leaf = variation(x, y);
      for (let i = 0; i < 5; i++) {
        const angle = (i + leaf) * Math.PI * .4;
        const dx = Math.cos(angle) * size * .54;
        const dy = Math.sin(angle) * size * .54;
        dot(x + dx, y + dy, size * (.30 + variation(x + i, y) * .23),
          dy > 0 ? palette.treeLeafDark : palette.treeLeafLight);
        dot(x + dx - size * .08, y + dy - size * .19, size * .18,
          dy > 0 ? palette.treeTipDark : palette.treeTipLight);
      }
      dot(x - size * .32, y - size * .36, size * .24, palette.treeHighlight);
    }
  }

  function pointsAlong(points, interval, draw) {
    let next = interval / 2;
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1];
      const dx = points[i][0] - x;
      const dy = points[i][1] - y;
      const distance = Math.hypot(dx, dy);
      while (next < distance) {
        draw(x + dx * next / distance, y + dy * next / distance, dx / distance, dy / distance);
        next += interval;
      }
      next -= distance;
    }
  }

  function stripPath(line, width, height = 0) {
    return makePath(stripOutline(line, width, height), true);
  }

  function taxiwayLights({ line, width }, centre, edge) {
    pointsAlong(line, 11 * metre, (x, y) => {
      if (viewport.contains([x, y])) centre(x, y);
    });
    for (const side of [-1, 1]) {
      pointsAlong(offsetLine(line, side * width * .54), 24 * metre, (x, y, dx, dy) => {
        if (viewport.contains([x, y])) edge(x, y, dx, dy, side);
      });
    }
  }

  function lineDistances(line) {
    const distances = [0];
    for (let i = 1; i < line.length; i++) {
      distances.push(distances.at(-1) + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    }
    return distances;
  }

  function coordinateAt(line, distances, distance) {
    const end = distances.findIndex((known) => known >= distance);
    if (end <= 0) return end === 0 ? line[0] : line.at(-1);
    const amount = (distance - distances[end - 1]) / (distances[end] - distances[end - 1] || 1);
    return line[end - 1].map((n, axis) => n + (line[end][axis] - n) * amount);
  }

  function roadDeck(line, rise, start, end) {
    if (start === rise && end === rise) return offsetLine(line, 0, rise);
    const distances = lineDistances(line);
    const total = distances.at(-1);
    if (!total) return line;
    const transition = Math.min(17, total * .5);
    const stations = new Set(distances);
    for (const fraction of [.25, .5, .75, 1]) {
      stations.add(transition * fraction);
      stations.add(total - transition * fraction);
    }
    return [...stations].sort((a, b) => a - b).map((station) => {
      const [x, y] = coordinateAt(line, distances, station);
      const leading = Math.max(0, 1 - station / transition);
      const trailing = Math.max(0, 1 - (total - station) / transition);
      return [x, y - rise - (start - rise) * leading - (end - rise) * trailing];
    });
  }

  function laneSegment(line, start, end) {
    if (!start && !end) return line;
    const distances = lineDistances(line);
    const length = distances.at(-1);
    const from = Math.min(length * .23, start);
    const to = length - Math.min(length * .23, end);
    return [coordinateAt(line, distances, from), ...line.filter((_, i) => distances[i] > from && distances[i] < to),
      coordinateAt(line, distances, to)];
  }

  function drawRoads() {
    const roadLevels = new Map();
    const height = 5.5 * metre * .73;
    const aisles = new Set(['aisle', 'parking-aisle']);
    for (const [kind, grossWidth, lanes, oneWay, level, coords, structure] of scene.roads) {
      if ((!detail && (kind === 'path' || kind === 'crossing' || aisles.has(kind))) || !visible(coords)) continue;
      const line = points(coords);
      const start = roadEnds.get(coords[0].join(','));
      const end = roadEnds.get(coords.at(-1).join(','));
      const terminalGrade = (junction) => {
        if (junction?.connections === 1 && structure === 'bridge' && kind !== 'path') return 0;
        return (junction?.level ?? level) * height;
      };
      const deck = roadDeck(line, level * height, terminalGrade(start), terminalGrade(end));
      const road = { kind, width: grossWidth * metre, lanes, oneWay, line, deck, structure,
        start: start?.connections ?? 0, end: end?.connections ?? 0 };
      if (!roadLevels.has(level)) roadLevels.set(level, []);
      roadLevels.get(level).push(road);
    }
    const asphalt = surface('road', palette.roadFallback);
    const narrow = new Set(['path', 'crossing']);
    const paintLine = (line, offset, color, width, dash) =>
      stroke(makePath(offsetLine(line, offset)), color, width, dash);
    // Trace the road in the ground plane, then apply pitch to its width.
    // Rounded joins also close seams where intersecting ways share a node.
    const paintDeck = (line, width, color, drop = 0) => {
      ctx.save();
      ctx.scale(1, PITCH_SCALE);
      stroke(makePath(line.map(([x, y]) => [x, (y + drop) / PITCH_SCALE])), color, width);
      ctx.restore();
    };

    for (const [level, roads] of [...roadLevels.entries()].sort((a, b) => a[0] - b[0])) {
      const rise = level * height;
      for (const { kind, width, line, deck, structure } of roads) {
        if (rise && structure === 'bridge') {
          const shade = line.map(([x, y]) => [x + rise * .82, y + rise * .34]);
          paintDeck(shade, width + 1.6, palette.roadBridgeShadow);
          pointsAlong(line, 16 * metre, (x, y) => {
            if (!viewport.contains([x, y])) return;
            stroke(makePath([[x, y + .7], [x, y - rise]]), palette.pierFill, 1.7);
            stroke(makePath([[x - .4, y + .5], [x - .4, y - rise]]), palette.pierHighlight, .54);
          });
        }
        const edge = narrow.has(kind) ? .35 : aisles.has(kind) ? .65 : 1.25;
        paintDeck(deck, width + edge, rise ? palette.roadEdgeRaised : palette.roadEdgeGround, rise ? .69 : 0);
      }
      for (const { kind, width, deck, structure } of roads) {
        const pavement = narrow.has(kind) ? palette.roadPath : aisles.has(kind) ? palette.roadAisle
          : structure === 'covered' ? palette.roadCovered : asphalt;
        paintDeck(deck, width, pavement);
      }
      if (!detail) continue;
      for (const { kind, width, lanes, oneWay, deck, start, end } of roads) {
        if (kind === 'crossing') {
          pointsAlong(deck, .85, (x, y, dx, dy) => {
            const half = width * .43;
            stroke(makePath([[x - dy * half, y + dx * half], [x + dy * half, y - dx * half]]), palette.crossing, .33);
          });
          continue;
        }
        if (kind === 'path' || aisles.has(kind)) continue;
        const outer = width * .47;
        const laneWidth = (width - (kind === 'highway' ? .65 : .18) * metre) / lanes;
        const edge = rise ? palette.laneEdgeRaised : palette.laneEdgeGround;
        const markers = laneSegment(deck, start > 2 ? width * .54 : 0, end > 2 ? width * .54 : 0);
        if (lanes > 1 || rise || kind === 'service') {
          paintLine(markers, outer, edge, .18);
          paintLine(markers, -outer, edge, .18);
        }
        for (let i = 1; i < lanes; i++) {
          const opposing = !oneWay && i === Math.floor(lanes / 2);
          const offset = (i - lanes / 2) * laneWidth;
          paintLine(markers, offset, palette.laneDash, opposing ? .24 : .19, opposing ? [3.5, 1.45] : [1.9, 2.1]);
        }
        if (palette.streetLight && (kind === 'highway' || kind === 'main')) {
          pointsAlong(offsetLine(deck, outer + .45), 28 * metre, (x, y) => {
            if (viewport.contains([x, y])) lamp(x, y, palette.streetLight, .34);
          });
        }
      }
    }
  }

  function woodland(coords) {
    const ring = points(coords);
    const path = makePath(ring, true);
    fill(path, palette.woodFill);
    if (scale < 0.28) return;
    const xs = ring.map(([x]) => x);
    const ys = ring.map(([, y]) => y);
    const left = Math.max(viewport.min.x - 10, Math.min(...xs));
    const right = Math.min(viewport.max.x + 10, Math.max(...xs));
    const top = Math.max(viewport.min.y - 10, Math.min(...ys));
    const bottom = Math.min(viewport.max.y + 10, Math.max(...ys));
    const matrix = ctx.getTransform();
    for (let y = Math.ceil(top / 12) * 12; y < bottom; y += 12) {
      for (let x = Math.ceil(left / 12) * 12; x < right; x += 12) {
        const tx = x + variation(x, y) * 10, ty = y + variation(y, x) * 10;
        if (ctx.isPointInPath(path, tx * matrix.a + matrix.e, ty * matrix.d + matrix.f)) {
          tree(tx, ty, 2.9 + variation(tx, ty) * 4.4);
        }
      }
    }
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.save();
  const outline = makePath(groundCorners, true);
  ctx.clip(outline);
  const terrain = ctx.createLinearGradient(...groundCorners[0], ...groundCorners[2]);
  terrain.addColorStop(0, palette.terrainGradient[0]);
  terrain.addColorStop(0.48, palette.terrainGradient[1]);
  terrain.addColorStop(1, palette.terrainGradient[2]);
  fill(outline, terrain);

  for (const [kind, coords] of scene.land) {
    if (!visible(coords)) continue;
    const path = makePath(points(coords), true);
    fill(path, palette.land[kind]);
    stroke(path, palette.landStroke, 1.4);
  }

  const airportGrain = scale >= 0.28 ? grain(textures.airportGrain) : null;
  for (const coords of scene.airport.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, palette.airportFill);
    stroke(path, palette.airportStroke, 2);
    if (airportGrain) fill(path, airportGrain);
  }
  if (airportGrain) fill(outline, grain(textures.terrainGrain));

  for (const coords of scene.woods.filter(visible)) woodland(coords);
  for (const coords of scene.treeRows.filter(visible)) {
    pointsAlong(points(coords), 8, (x, y) => tree(x, y, 2.7 + variation(x, y) * 2.3));
  }
  if (scale > 0.55) {
    for (const coords of scene.trees) {
      const [x, y] = project(coords);
      if (viewport.contains([x, y])) tree(x, y, 2.5 + variation(x, y) * 1.9);
    }
  }

  for (const [kind, coords] of scene.streams) {
    if (!visible(coords)) continue;
    const path = makePath(points(coords));
    const width = metre * (kind === 'river' ? 15 : 5);
    stroke(path, palette.streamBank, width + 4);
    stroke(path, kind === 'river' ? palette.river : palette.stream, width);
  }
  for (const coords of scene.water.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, palette.waterFill);
    stroke(path, palette.waterStroke, 1.7);
  }

  function drawParking() {
    const lots = scene.parking.filter(([, coords]) => visible(coords));
    for (const [, coords] of lots) {
      const yard = makePath(points(coords), true);
      fill(yard, palette.parkingFill);
      stroke(yard, palette.parkingStroke, .65);
    }
    if (!detail) return;
    const markings = parkingInView(visible);
    for (const [inferred] of markings) stroke(inferred, palette.parkingInferred, .155);
    for (const [, mapped] of markings) {
      stroke(mapped, palette.parkingMapped, .19);
    }
  }

  drawParking();
  drawRoads();

  function building(coords, elevation, roof, windows = false) {
    const ring = points(coords);
    const footprint = makePath(ring, true);
    const roofPath = makePath(ring.map(([x, y]) => [x, y - elevation]), true);

    ctx.save();
    ctx.translate(elevation * 0.9, elevation * 0.42);
    fill(footprint, palette.buildingShadow);
    stroke(footprint, palette.buildingShadow, Math.max(1, elevation * 0.5));
    ctx.restore();

    const sides = ring.slice(1).map((end, index) => [ring[index], end]);
    sides.sort((a, b) => Math.max(a[0][1], a[1][1]) - Math.max(b[0][1], b[1][1]));
    for (const [[x, y], [endX, endY]] of sides) {
      fill(makePath([[x, y], [endX, endY], [endX, endY - elevation], [x, y - elevation]], true),
        endX > x ? palette.wallLit : palette.wallShade);
      if (windows && detail) {
        for (const level of [.35, .62]) {
          const sill = elevation * level;
          const window = makePath([[x, y - sill], [endX, endY - sill]]);
          stroke(window, palette.windowSill, Math.min(1.65, elevation * .22));
          stroke(window, palette.windowGlass, Math.min(1.2, elevation * .15), [1.45, .26]);
        }
      }
    }
    fill(roofPath, roof);
    stroke(roofPath, palette.roofStroke, 0.75);
    return roofPath;
  }

  const roofs = palette.roofs;
  const buildings = scene.buildings.filter(([, , coords]) => visible(coords));
  for (const [height, color, coords] of buildings) {
    const style = variation(...points(coords)[0]);
    const elevation = ordinaryBuildingRise(height, points(coords));
    const roof = !palette.isNight && /^#[a-f\d]{3}([a-f\d]{3})?$/i.test(color)
      ? color
      : roofs[Math.floor(style * roofs.length)];
    const roofPath = building(coords, elevation, roof, elevation >= 3.4);
    if (!detail || elevation < 2.2) continue;
    ctx.save();
    ctx.clip(roofPath);
    const roofBounds = L.bounds(offsetLine(points(coords), 0, elevation));
    const { x, y } = roofBounds.min;
    const size = roofBounds.getSize();
    for (let stripe = y + 1; stripe < y + size.y; stripe += 3.1) {
      stroke(makePath([[x, stripe], [x + size.x, stripe]]), palette.roofStripe, .24);
    }
    ctx.restore();
  }

  const apronSurface = surface('apron', palette.apronFallback);
  const visibleStands = scene.stands.filter(visible);
  const litAprons = wetLights && groundLights ? new Path2D() : null;
  for (const coords of airport.aprons.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, apronSurface);
    if (pavementFinish) fill(path, pavementFinish);
    if (litAprons) litAprons.addPath(path);
    stroke(path, palette.apronStroke, 1.05);
  }
  if (litAprons) {
    ctx.save();
    ctx.clip(litAprons);
    for (const coords of visibleStands) {
      const [x, y] = points(coords).at(-1);
      if (viewport.contains([x, y])) reflection(x, y, palette.standFlood, 30 * metre, 62 * metre);
    }
    ctx.restore();
  }

  const taxiways = scene.taxiways.filter(([, , coords]) => visible(coords))
    .map(([ref, width, coords]) => {
      const line = points(coords);
      return { ref, width: width * metre, line, path: stripPath(line, width * metre) };
    });
  const taxiSurface = surface('taxiway', palette.taxiFallback);
  for (const { line, width } of taxiways) fill(stripPath(line, width + 2.8), palette.taxiShoulder);
  for (const { line, width } of taxiways) fill(stripPath(line, width + .6), palette.taxiEdge);
  for (const { path } of taxiways) {
    fill(path, taxiSurface);
    if (pavementFinish) fill(path, pavementFinish);
  }
  if (wetLights && groundLights) {
    for (const taxiway of taxiways) {
      if (!taxiway.ref) continue;
      ctx.save();
      ctx.clip(taxiway.path);
      taxiwayLights(taxiway,
        (x, y) => reflection(x, y, palette.taxiCentreLamp, 4.4, 11),
        (x, y, dx, dy, side) => edgeReflection(x, y, dx, dy, side, palette.taxiEdgeLamp, 6, 15));
      ctx.restore();
    }
  }
  for (const { line, width, ref } of taxiways) {
    if (detail && ref) {
      stroke(makePath(offsetLine(line, width * .445)), palette.taxiShoulderLine, .22);
      stroke(makePath(offsetLine(line, -width * .445)), palette.taxiShoulderLine, .22);
    }
    stroke(makePath(line), palette.taxiCentreBg, .75);
    stroke(makePath(line), palette.taxiCentreLine, detail ? .49 : .82);
  }

  if (groundLights) {
    const strength = detail ? 1 : .72;
    for (const taxiway of taxiways) {
      if (!taxiway.ref) continue;
      taxiwayLights(taxiway,
        (x, y) => lamp(x, y, palette.taxiCentreLamp, .42 * strength),
        (x, y) => lamp(x, y, palette.taxiEdgeLamp, .44 * strength));
    }
  }

  for (const [coord, before, after] of scene.holdingPositions) {
    const [x, y] = project(coord);
    if (!detail || !viewport.contains([x, y])) continue;
    const [ax, ay] = project(before);
    const [bx, by] = project(after);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(by - ay, bx - ax) + Math.PI / 2);
    for (const offset of [-.68, -.22, .23, .69]) {
      stroke(makePath([[-4.2, offset], [4.2, offset]]), palette.holdingBar, .22, offset > 0 ? [.48, .40] : []);
    }
    ctx.restore();
  }

  if (palette.standFlood && groundLights) {
    for (const coords of visibleStands) {
      const line = points(coords);
      const head = line.at(-1);
      if (!viewport.contains(head)) continue;
      dot(head[0], head[1], 11 * metre, palette.standFlood + '16');
      dot(head[0], head[1], 5.5 * metre, palette.standFlood + '1c');
    }
  }

  for (const coords of visibleStands) {
    const line = points(coords);
    stroke(makePath(line), palette.standLead, Math.max(0.6, metre * 1.16));
    if (!detail) continue;
    const head = line.at(-1);
    const tail = line.at(-2);
    const angle = Math.atan2(head[1] - tail[1], head[0] - tail[0]);
    ctx.save();
    ctx.translate(...head);
    ctx.rotate(angle);
    ctx.fillStyle = palette.standStopBg;
    ctx.fillRect(-2.85, 2.45, 3.05, 2.15);
    ctx.fillStyle = palette.standStopText;
    ctx.fillRect(-2.1, 2.97, 1.5, 1.05);
    const clearance = makePath([[-8.6, 2.25], [-4.7, 6.7], [1.4, 6.7]]);
    stroke(clearance, palette.standClearance, .26);
    for (let i = 0; i < 5; i++) {
      stroke(makePath([[-7.9 + i * .63, 3.0 + i * .7], [-6.8 + i * .64, 2.5 + i * .7]]), palette.standHatch, .20);
    }
    ctx.strokeStyle = palette.standBar;
    ctx.beginPath();
    ctx.moveTo(-1, -1.8);
    ctx.lineTo(-1, 1.8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.lineCap = 'butt';
  for (const coords of scene.stopways.filter(visible)) {
    stroke(makePath(points(coords)), palette.stopway, 48 * metre);
  }
  for (const runway of airport.runways) {
    if (!visible(runway.line)) continue;
    const line = points(runway.line);
    const path = makePath(line);
    const dx = line.at(-1)[0] - line[0][0], dy = line.at(-1)[1] - line[0][1];
    const widthScale = PITCH_SCALE * Math.hypot(dx, dy / PITCH_SCALE) / Math.hypot(dx, dy);
    const groundWidth = (runway.ref === '16/34' ? 60 : 45) * metre;
    const width = groundWidth * widthScale;
    const edges = [-1, 1].map((side) => ({ side, line: offsetLine(line, width * .47 * side) }));
    const thresholds = [line[0], line.at(-1)].map((end, index) => {
      const other = index === 0 ? line.at(-1) : line[0];
      return { end, angle: Math.atan2(other[1] - end[1], other[0] - end[0]) + Math.PI / 2 };
    });
    stroke(path, palette.runwayShoulder, width + 9);
    stroke(path, palette.runwayEdgeStripe, width + 3);
    stroke(path, surface('runway', palette.runwayFallback), width);
    if (pavementFinish) stroke(path, pavementFinish, width);
    if (wetLights) {
      ctx.save();
      ctx.clip(stripPath(line, groundWidth));
      for (const { side, line: edge } of edges) {
        pointsAlong(edge, 16, (x, y, dx, dy) => {
          if (viewport.contains([x, y])) edgeReflection(x, y, dx, dy, side, palette.runwayEdgeLamp, 7.5, 19);
        });
      }
      if (palette.runwayEndLamp) {
        for (const { end, angle } of thresholds) {
          if (!viewport.contains(end)) continue;
          ctx.save();
          ctx.translate(...end);
          ctx.rotate(angle);
          for (let k = -3; k <= 3; k++) reflection(k * width * .12, -1, palette.runwayEndLamp, 5, 12, Math.PI);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    stroke(path, palette.runwayCentreLine, detail ? .89 : 1.4, [9, 11]);

    for (const { line: edge } of edges) {
      if (detail) stroke(makePath(edge), palette.runwayEdgeLine, .38);
      pointsAlong(edge, 16, (x, y) => {
        if (viewport.contains([x, y])) lamp(x, y, palette.runwayEdgeLamp, .48);
      });
    }

    const names = String(runway.ref).split('/');
    for (const [index, { end, angle }] of thresholds.entries()) {
      ctx.save();
      ctx.translate(...end);
      ctx.rotate(angle);
      ctx.fillStyle = palette.runwayThreshold;
      for (const offset of [-0.38, -0.28, -0.18, 0.12, 0.22, 0.32]) ctx.fillRect(width * offset, -12, width * 0.055, 8);
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(names[index] ?? '', 0, -17);
      for (const side of [-1, 1]) {
        ctx.fillStyle = palette.runwayTouchdownShade;
        ctx.fillRect(side * width * 0.13 - width * 0.035, -168, width * 0.07, 122);
        ctx.fillStyle = palette.runwayTouchdownMark;
        ctx.fillRect(side * width * 0.29 - 1.6, -112, 3.2, 15);
      }
      if (palette.runwayEndLamp) {
        for (let k = -3; k <= 3; k++) {
          lamp(k * width * 0.12, -1, palette.runwayEndLamp, .42);
        }
      }
      ctx.restore();
    }
  }
  for (const coords of scene.approachLights) {
    const [x, y] = project(coords);
    if (viewport.contains([x, y])) {
      dot(x, y, .9, palette.approachMount);
      lamp(x, y, palette.approachLamp, .64);
    }
  }
  ctx.lineCap = 'round';

  for (const coords of scene.hangars.filter(visible)) building(coords, HANGAR_RISE, palette.hangarRoof);
  for (const [ref, height, coords] of scene.terminals.filter((entry) => visible(entry[2]))) {
    const elevation = buildingRise(height);
    const roof = building(coords, elevation, surface('roof', palette.roofFallback), true);
    ctx.save();
    ctx.clip(roof);
    const ring = points(coords);
    const xs = ring.map(([x]) => x);
    const ys = ring.map(([, y]) => y);
    const top = Math.min(...ys) - elevation, bottom = Math.max(...ys) - elevation;
    const left = Math.min(...xs) - 4, width = Math.max(...xs) - left;
    for (let y = top + 3; y < bottom; y += 5.4) {
      ctx.fillStyle = palette.terminalRib;
      ctx.fillRect(left, y, width, 0.76);
      if (!detail) continue;
      for (let x = left + 4; x < left + width; x += 8.1) {
        if (variation(x, y) < 0.54) continue;
        ctx.fillStyle = palette.terminalUnitShadow;
        ctx.fillRect(x + 0.7, y + 0.8, 3.2, 1.6);
        ctx.fillStyle = palette.terminalUnit;
        ctx.fillRect(x, y, 3.2, 1.6);
        ctx.fillStyle = palette.terminalUnitTop;
        ctx.fillRect(x + 0.3, y, 2.3, 0.42);
      }
    }
    ctx.restore();
    if (ref && scale >= 1) {
      const centre = ring.reduce(([x, y], [px, py]) => [x + px, y + py], [0, 0]);
      mapLabel(ref, centre[0] / ring.length, centre[1] / ring.length - elevation, 11, palette.terminalLabel);
    }
  }
  for (const coords of scene.bridges.filter(visible)) {
    const ring = points(coords);
    const rise = BRIDGE_RISE;
    const shadow = ring.map(([x, y]) => [x + rise * .84, y + rise * .56]);
    fill(stripPath(shadow, 2.9), palette.bridgeShadow);
    ctx.lineCap = 'butt';
    const shell = stripPath(ring, 2.5, rise);
    fill(stripPath(ring, BRIDGE_UNDER_WIDTH, BRIDGE_UNDER_RISE), palette.bridgeUnder);
    fill(shell, palette.bridgeDeck);
    stroke(shell, palette.bridgeStroke, .30);
    const leftRail = makePath(offsetLine(ring, -.86, rise));
    stroke(leftRail, palette.bridgeRail, .20);
    if (detail) {
      const joints = new Path2D();
      pointsAlong(ring, .82, (x, y, dx, dy) => {
        joints.moveTo(x + dy * .96, y - dx * .96 - rise);
        joints.lineTo(x - dy * .96, y + dx * .96 - rise);
      });
      stroke(joints, palette.bridgeJoint, .17);
      pointsAlong(ring, 5.8, (x, y) => {
        stroke(makePath([[x, y - .1], [x, y - rise + .32]]), palette.bridgePost, .48);
        dot(x, y, .53, palette.bridgeFoot);
      });
    }
    const [x, y] = ring.at(-1);
    dot(x + .53, y + .28, 1.05, palette.bridgeCapShadow);
    dot(x, y - rise + .26, 1.48, palette.bridgeCapUnder);
    dot(x, y - rise, 1.39, palette.bridgeCap);
    dot(x, y - rise, .71, palette.bridgeCapInner);
    ctx.lineCap = 'round';
  }
  for (const [height, coords] of scene.towers) {
    if (!visible(coords)) continue;
    const [x, y] = points(coords)[0];
    const elevation = height * metre * 0.73;
    stroke(makePath([[x + elevation * 0.75, y + 7], [x, y]]), palette.towerShadow, 5);
    stroke(makePath([[x, y], [x, y - elevation]]), palette.towerShaft, 4.6);
    stroke(makePath([[x + 1.3, y], [x + 1.3, y - elevation]]), palette.towerHighlight, 1.8);
    dot(x, y - elevation, 4.9, palette.towerPodUnder);
    dot(x, y - elevation - 2.2, 4.3, palette.towerPodCab);
    dot(x + 1, y - elevation - 4.5, 0.95, palette.towerBeacon);
    if (palette.towerBeaconGlow) lamp(x + 1, y - elevation - 4.5, palette.towerBeaconGlow, .72);
  }

  function mapLabel(text, x, y, size, color) {
    ctx.font = `bold ${size / scale}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 2.2 / scale;
    ctx.strokeStyle = palette.labelStroke;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  if (scale >= 2) {
    for (const [ref, coords] of scene.gateLabels) {
      const [x, y] = project(coords);
      if (!viewport.contains([x, y])) continue;
      dot(x, y, 1.3, palette.gateDot);
      mapLabel(ref, x, y + 11 / scale, 9, palette.gateLabel);
    }
  }

  ctx.restore();

  function fadeEdges(a, b, opposite, fade) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const projection = ((opposite[0] - a[0]) * -dy + (opposite[1] - a[1]) * dx) / (dx * dx + dy * dy);
    const mask = ctx.createLinearGradient(...a, a[0] - dy * projection, a[1] + dx * projection);
    mask.addColorStop(0, '#0000');
    mask.addColorStop(fade, '#000');
    mask.addColorStop(1 - fade, '#000');
    mask.addColorStop(1, '#0000');
    ctx.fillStyle = mask;
    const { x, y } = viewport.min;
    const size = viewport.getSize();
    ctx.fillRect(x - 1, y - 1, size.x + 2, size.y + 2);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  fadeEdges(groundCorners[0], groundCorners[3], groundCorners[1], 0.13);
  fadeEdges(groundCorners[0], groundCorners[1], groundCorners[3], 0.15);
  ctx.restore();
}
