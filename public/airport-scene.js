// The affine projection keeps the airport, aircraft, and Leaflet interactions
// in the same coordinate system while giving the miniature an oblique view.
const LAND_COLORS = {
  grass: '#b7c58a',
  meadow: '#c5ca91',
  farmland: '#ceca92',
  residential: '#c2bd99',
  industrial: '#c1bba6',
  commercial: '#ccc1a4',
  orchard: '#aeb780',
  construction: '#c8b387',
};

const ANGLE = -23 * Math.PI / 180;
const PITCH_SCALE = 0.73;
const COS = Math.cos(ANGLE);
const SIN = Math.sin(ANGLE);
const DRAWING_ZOOM = 16;
const METRE = 2 ** DRAWING_ZOOM * 256 / (40075016.69 * Math.cos(37.67 * Math.PI / 180));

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

export function miniatureAircraftTransform(track) {
  return `scaleY(${PITCH_SCALE}) rotate(${track - ANGLE * 180 / Math.PI}deg)`;
}

export function makeAirportScene(L, airport, scene, crs) {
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
  const textures = {
    apron: surfaceTile('#bbb4a2', ['#e5d4ae35', '#645f582b', '#e7e1d45c'], '#3c403835'),
    taxiway: surfaceTile('#666d68', ['#b0b1a05c', '#3d47475c', '#82868548'], '#353d3440'),
    runway: surfaceTile('#434f4d', ['#b0ada144', '#18261f55', '#666f6860'], '#202a2b66'),
    roof: surfaceTile('#d6dcd1', ['#84988d30', '#f5f4e766', '#a0b3a83d'], '#62746b30'),
  };

  function projectedPoints(coords) {
    if (!pointsCache.has(coords)) pointsCache.set(coords, coords.map(project));
    return pointsCache.get(coords);
  }

  function touchesWindow(coords, window) {
    if (!boundsCache.has(coords)) boundsCache.set(coords, L.bounds(projectedPoints(coords)));
    return boundsCache.get(coords).intersects(window);
  }

  let overview = null;
  const overviewScale = 0.34;
  function prepareOverview() {
    if (overview) return overview;
    const canvas = L.DomUtil.create('canvas', 'scene-canvas scene-overview leaflet-zoom-animated');
    const size = coverage.getSize();
    canvas.width = Math.ceil(size.x * overviewScale);
    canvas.height = Math.ceil(size.y * overviewScale);
    const ctx = canvas.getContext('2d');
    ctx.scale(overviewScale, overviewScale);
    paintScene(ctx, airport, scene, ground, coverage, overviewScale, project, {
      points: projectedPoints,
      visible: () => true,
    }, textures);
    overview = canvas;
    return overview;
  }

  // Leaflet positions and scales the renderer during drag and zoom. Redraw the
  // visible region at native resolution after movement instead of enlarging a bitmap.
  const SceneRenderer = L.Renderer.extend({
    _initContainer() {
      this._container = L.DomUtil.create('canvas', 'scene-canvas');
      this._ctx = this._container.getContext('2d');
      this._overview = prepareOverview();
      this.getPane().append(this._overview);
    },

    _destroyContainer() {
      this._container.remove();
      this._overview.remove();
      this._container = this._ctx = this._overview = null;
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
      L.Renderer.prototype._update.call(this);
      this._moveOverview(this._center, this._zoom);
      const canvas = this._container;
      const { x: width, y: height } = this._bounds.getSize();
      const density = Math.min(window.devicePixelRatio || 1, 2);
      L.DomUtil.setPosition(canvas, this._bounds.min);
      canvas.width = Math.ceil(width * density);
      canvas.height = Math.ceil(height * density);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const scale = this._map.getZoomScale(this._zoom, DRAWING_ZOOM);
      const corner = this._map.getPixelOrigin().add(this._bounds.min).divideBy(scale).subtract(origin);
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
      }, textures);
    },
  });

  return new SceneRenderer({
    pane: 'scenery',
    padding: 0.22,
    attribution: 'Airport scenery © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  });
}

function paintScene(ctx, airport, scene, groundCorners, viewport, scale, project, geometry, textures) {
  const { points, visible } = geometry;
  const metre = METRE;
  const detail = scale > 1.1;
  const surface = (kind, fallback) => detail ? ctx.createPattern(textures[kind], 'repeat') : fallback;

  function makePath(points, close = false) {
    const path = new Path2D();
    path.moveTo(...points[0]);
    for (const point of points.slice(1)) path.lineTo(...point);
    if (close) path.closePath();
    return path;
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

  function variation(x, y) {
    const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return value - Math.floor(value);
  }

  function texture(path, colors) {
    if (scale < 0.28) return;
    ctx.save();
    if (path) ctx.clip(path);
    const startX = Math.floor(viewport.min.x / 11) * 11;
    const startY = Math.floor(viewport.min.y / 11) * 11;
    for (let y = startY; y < viewport.max.y; y += 11) {
      for (let x = startX; x < viewport.max.x; x += 11) {
        const noise = variation(x, y);
        ctx.fillStyle = colors[Math.floor(noise * colors.length)];
        ctx.fillRect(x + noise * 8, y + variation(y, x) * 8, 1 + noise * 2, 1);
      }
    }
    ctx.restore();
  }

  function tree(x, y, size) {
    dot(x + size * 0.55, y + size * 0.65, size * 1.05, '#526b4555');
    dot(x, y, size, '#5d7a4f');
    dot(x - size * 0.27, y - size * 0.29, size * 0.72, '#78935d');
    dot(x - size * 0.43, y - size * 0.49, size * 0.35, '#8da36b');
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

  function woodland(coords) {
    const ring = points(coords);
    const path = makePath(ring, true);
    fill(path, '#98aa72');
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
  terrain.addColorStop(0, '#a5b97f');
  terrain.addColorStop(0.48, '#c0c88e');
  terrain.addColorStop(1, '#b1be88');
  fill(outline, terrain);

  for (const [kind, coords] of scene.land) {
    if (!visible(coords)) continue;
    const path = makePath(points(coords), true);
    fill(path, LAND_COLORS[kind]);
    stroke(path, '#65784645', 1.4);
  }

  for (const coords of scene.airport.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, '#c8cf96');
    stroke(path, '#899b6f', 2);
    texture(path, ['#f2e9a854', '#87975355']);
  }
  texture(null, ['#f2ebb444', '#68744833', '#f7f1cd55']);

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
    stroke(path, '#76976e', width + 4);
    stroke(path, kind === 'river' ? '#61958d' : '#7da294', width);
  }
  for (const coords of scene.water.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, '#75a49a');
    stroke(path, '#608a76', 1.7);
  }

  for (const coords of scene.parking.filter(visible)) {
    const ring = points(coords);
    const yard = makePath(ring, true);
    fill(yard, '#8a8f83');
    stroke(yard, '#c1bea9', 0.9);
    if (!detail) continue;
    ctx.save();
    ctx.clip(yard);
    const area = L.bounds(ring);
    const aisles = new Path2D();
    const stalls = new Path2D();
    for (let y = area.min.y + 7; y < area.max.y; y += 11) {
      aisles.moveTo(area.min.x, y);
      aisles.lineTo(area.max.x, y);
      for (let x = area.min.x + 2; x < area.max.x; x += 2.2) {
        stalls.moveTo(x, y);
        stalls.lineTo(x + 0.8, y - 3);
      }
    }
    stroke(aisles, '#ded8bb', 0.54);
    stroke(stalls, '#d6d6bd', 0.42);
    ctx.restore();
  }

  for (const kind of ['service', 'local', 'main', 'highway']) {
    const roads = scene.roads.filter(([roadKind, coords]) => roadKind === kind && visible(coords))
      .map(([, coords]) => makePath(points(coords)));
    const width = metre * { service: 4, local: 7, main: 13, highway: 18 }[kind];
    for (const path of roads) stroke(path, '#87917e', width + (kind === 'service' ? 0.7 : 2.5));
    for (const path of roads) stroke(path, kind === 'service' ? '#a6a28d' : '#e4dcb9', width);
    if (kind === 'highway') {
      for (const path of roads) stroke(path, '#fff3cd', 1.2, [5, 3]);
    }
  }

  function building(coords, elevation, roof, windows = false) {
    const ring = points(coords);
    const footprint = makePath(ring, true);
    const roofPath = makePath(ring.map(([x, y]) => [x, y - elevation]), true);

    ctx.save();
    ctx.translate(elevation * 0.9, elevation * 0.42);
    fill(footprint, '#37453540');
    stroke(footprint, '#37453540', Math.max(1, elevation * 0.5));
    ctx.restore();

    const sides = ring.slice(1).map((end, index) => [ring[index], end]);
    sides.sort((a, b) => Math.max(a[0][1], a[1][1]) - Math.max(b[0][1], b[1][1]));
    for (const [[x, y], [endX, endY]] of sides) {
      fill(makePath([[x, y], [endX, endY], [endX, endY - elevation], [x, y - elevation]], true),
        endX > x ? '#a0a594' : '#687771');
      if (windows && scale > 1) {
        stroke(makePath([[x, y - elevation * 0.58], [endX, endY - elevation * 0.58]]),
          '#526c65', 1.35, [2.6, 1.1]);
      }
    }
    fill(roofPath, roof);
    stroke(roofPath, '#6d796663', 0.75);
    return roofPath;
  }

  const roofs = ['#e1d7b8', '#cba58a', '#c8ceba', '#d9ddce', '#aab5a8'];
  for (const coords of scene.buildings.filter(visible)) {
    const style = variation(...points(coords)[0]);
    building(coords, 1.8 + style * 2.1, roofs[Math.floor(style * roofs.length)]);
  }

  const apronSurface = surface('apron', '#adb09d');
  for (const coords of airport.aprons.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, apronSurface);
    stroke(path, '#969782', 1.05);
  }

  const taxiways = scene.taxiways.filter(visible).map((coords) => makePath(points(coords)));
  const taxiSurface = surface('taxiway', '#6d7568');
  for (const path of taxiways) stroke(path, '#888e78', 32 * metre);
  for (const path of taxiways) stroke(path, '#505953', 26 * metre);
  for (const path of taxiways) stroke(path, taxiSurface, 24 * metre);
  for (const path of taxiways) stroke(path, '#d7b965', Math.max(0.8, metre * 2));

  for (const coords of scene.stands.filter(visible)) {
    const line = points(coords);
    stroke(makePath(line), '#e7be62', Math.max(0.6, metre * 1.16));
    if (!detail) continue;
    const head = line.at(-1);
    const tail = line.at(-2);
    const angle = Math.atan2(head[1] - tail[1], head[0] - tail[0]);
    ctx.save();
    ctx.translate(...head);
    ctx.rotate(angle);
    ctx.strokeStyle = '#995d50b0';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(-3, 2.5, 4.2, 2.8);
    ctx.strokeStyle = '#f7dfa2';
    ctx.beginPath();
    ctx.moveTo(-1, -1.8);
    ctx.lineTo(-1, 1.8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.lineCap = 'butt';
  for (const coords of scene.stopways.filter(visible)) {
    stroke(makePath(points(coords)), '#626961', 48 * metre);
  }
  for (const runway of airport.runways) {
    if (!visible(runway.line)) continue;
    const line = points(runway.line);
    const path = makePath(line);
    const dx = line.at(-1)[0] - line[0][0], dy = line.at(-1)[1] - line[0][1];
    const widthScale = PITCH_SCALE * Math.hypot(dx, dy / PITCH_SCALE) / Math.hypot(dx, dy);
    const width = (runway.ref === '16/34' ? 60 : 45) * metre * widthScale;
    stroke(path, '#8a926d', width + 9);
    stroke(path, '#e0d7aa', width + 3);
    stroke(path, surface('runway', '#464f48'), width);
    stroke(path, '#f3edcd', 1.7, [9, 11]);

    pointsAlong(line, 16, (x, y, dx, dy) => {
      const edge = width * 0.47;
      dot(x + dy * edge, y - dx * edge, 1.1, '#f0dda3');
      dot(x - dy * edge, y + dx * edge, 1.1, '#f0dda3');
    });

    const names = String(runway.ref).split('/');
    for (const [index, end] of [line[0], line.at(-1)].entries()) {
      const other = index === 0 ? line.at(-1) : line[0];
      const angle = Math.atan2(other[1] - end[1], other[0] - end[0]);
      ctx.save();
      ctx.translate(...end);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = '#fff2cd';
      for (const offset of [-0.38, -0.28, -0.18, 0.12, 0.22, 0.32]) ctx.fillRect(width * offset, -12, width * 0.055, 8);
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(names[index] ?? '', 0, -17);
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#16282748';
        ctx.fillRect(side * width * 0.13 - width * 0.035, -168, width * 0.07, 122);
        ctx.fillStyle = '#f1eed7';
        ctx.fillRect(side * width * 0.29 - 1.6, -112, 3.2, 15);
      }
      ctx.restore();
    }
  }
  for (const coords of scene.approachLights) {
    const [x, y] = project(coords);
    if (viewport.contains([x, y])) {
      dot(x, y, 1.6, '#65756c');
      dot(x, y, 0.93, '#fff1ad');
    }
  }
  ctx.lineCap = 'round';

  for (const coords of scene.hangars.filter(visible)) building(coords, 6, '#cbd1c0');
  for (const [ref, height, coords] of scene.terminals.filter((entry) => visible(entry[2]))) {
    const elevation = height * metre * 0.73;
    const roof = building(coords, elevation, surface('roof', '#e2e7d6'), true);
    ctx.save();
    ctx.clip(roof);
    const ring = points(coords);
    const xs = ring.map(([x]) => x);
    const ys = ring.map(([, y]) => y);
    const top = Math.min(...ys) - elevation, bottom = Math.max(...ys) - elevation;
    const left = Math.min(...xs) - 4, width = Math.max(...xs) - left;
    for (let y = top + 3; y < bottom; y += 5.4) {
      ctx.fillStyle = '#7f9c8b45';
      ctx.fillRect(left, y, width, 0.76);
      if (!detail) continue;
      for (let x = left + 4; x < left + width; x += 8.1) {
        if (variation(x, y) < 0.54) continue;
        ctx.fillStyle = '#5c756d4d';
        ctx.fillRect(x + 0.7, y + 0.8, 3.2, 1.6);
        ctx.fillStyle = '#819a92';
        ctx.fillRect(x, y, 3.2, 1.6);
        ctx.fillStyle = '#e4eadb';
        ctx.fillRect(x + 0.3, y, 2.3, 0.42);
      }
    }
    ctx.restore();
    if (ref && scale >= 1) {
      const centre = ring.reduce(([x, y], [px, py]) => [x + px, y + py], [0, 0]);
      mapLabel(ref, centre[0] / ring.length, centre[1] / ring.length - elevation, 11, '#28423b');
    }
  }
  for (const coords of scene.bridges.filter(visible)) {
    const ring = points(coords);
    stroke(makePath(ring), '#43574e66', 3.8);
    ctx.lineCap = 'butt';
    const path = makePath(ring.map(([x, y]) => [x, y - 3.4]));
    stroke(path, '#637b73', 3.7);
    stroke(path, '#dbdfd4', 2.65);
    stroke(path, '#eff1e7', 0.68);
    const [x, y] = ring.at(-1);
    dot(x, y - 3.4, 1.54, '#aab8ae');
    ctx.lineCap = 'round';
  }
  for (const [height, coords] of scene.towers) {
    if (!visible(coords)) continue;
    const [x, y] = points(coords)[0];
    const elevation = height * metre * 0.73;
    stroke(makePath([[x + elevation * 0.75, y + 7], [x, y]]), '#5e6d4c8c', 5);
    stroke(makePath([[x, y], [x, y - elevation]]), '#d3d8c7', 4.6);
    stroke(makePath([[x + 1.3, y], [x + 1.3, y - elevation]]), '#9cae9c', 1.8);
    dot(x, y - elevation, 4.9, '#4f716c');
    dot(x, y - elevation - 2.2, 4.3, '#d4e2d2');
    dot(x + 1, y - elevation - 4.5, 0.95, '#b46a43');
  }

  function mapLabel(text, x, y, size, color) {
    ctx.font = `bold ${size / scale}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 2.2 / scale;
    ctx.strokeStyle = '#f8f1d8';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  if (scale >= 2) {
    for (const [ref, coords] of scene.gateLabels) {
      const [x, y] = project(coords);
      if (!viewport.contains([x, y])) continue;
      dot(x, y, 1.3, '#f6df91');
      mapLabel(ref, x, y + 11 / scale, 9, '#594726');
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
