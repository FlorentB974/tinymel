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
// How long to wait before re-requesting scene-detail.json after a failed fetch, and
// how many attempts to make before leaving the markings off until the next interaction.
const DETAIL_RETRY_MS = 15000;
const DETAIL_RETRY_MAX = 3;
const METRE = 2 ** DRAWING_ZOOM * 256 / (40075016.69 * Math.cos(37.67 * Math.PI / 180));
const GRAIN_DETAIL_DENSITY = 2;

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

export function makeAirportScene(L, airport, scene, crs, { loadDetail } = {}) {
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
  const textures = {
    apron: surfaceTile('#b9a792', ['#e5d4ae35', '#645f582b', '#e7e1d45c'], '#3c403843'),
    taxiway: surfaceTile('#50585d', ['#b0b1a029', '#3d474733', '#82868529'], '#353d3440'),
    road: surfaceTile('#535c62', ['#cecac426', '#323d402a', '#82868529'], '#353d3422'),
    runway: surfaceTile('#434f4d', ['#b0ada144', '#18261f55', '#666f6860'], '#202a2b66'),
    roof: surfaceTile('#d6dcd1', ['#84988d30', '#f5f4e766', '#a0b3a83d'], '#62746b30'),
    airportGrain: [false, true].map((detail) => grainTile(['#f2e9a854', '#87975355'], detail)),
    terrainGrain: [false, true].map((detail) => grainTile(['#f2ebb444', '#68744833', '#f7f1cd55'], detail)),
  };

  function projectedPoints(coords) {
    if (!pointsCache.has(coords)) pointsCache.set(coords, coords.map(project));
    return pointsCache.get(coords);
  }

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
      parkingInView,
    }, textures, roadEnds);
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
      this._paintedView = null;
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
      }, textures, roadEnds);
      if (scale > 1.1 && parkingMarkings === null) ensureDetail(this);
    },
  });

  return new SceneRenderer({
    pane: 'scenery',
    padding: 0.22,
    attribution: 'Airport scenery © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  });
}

function paintScene(ctx, airport, scene, groundCorners, viewport, scale, project, geometry, textures, roadEnds) {
  const { points, visible, parkingInView } = geometry;
  const metre = METRE;
  const detail = scale > 1.1;
  const surface = (kind, fallback) => detail ? ctx.createPattern(textures[kind], 'repeat') : fallback;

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

  function tree(x, y, size) {
    dot(x + size * 0.55, y + size * 0.65, size * 1.05, '#526b4555');
    dot(x, y, size, '#5d7a4f');
    dot(x - size * 0.27, y - size * 0.29, size * 0.72, '#78935d');
    dot(x - size * 0.43, y - size * 0.49, size * 0.35, '#8da36b');
    if (detail) {
      const leaf = variation(x, y);
      for (let i = 0; i < 5; i++) {
        const angle = (i + leaf) * Math.PI * .4;
        const dx = Math.cos(angle) * size * .54;
        const dy = Math.sin(angle) * size * .54;
        dot(x + dx, y + dy, size * (.30 + variation(x + i, y) * .23),
          dy > 0 ? '#637d4f' : '#879e65');
        dot(x + dx - size * .08, y + dy - size * .19, size * .18,
          dy > 0 ? '#7d955c' : '#a3b375');
      }
      dot(x - size * .32, y - size * .36, size * .24, '#a4b77b');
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

  function stripPath(line, width, height = 0) {
    return makePath([...offsetLine(line, width / 2, height), ...offsetLine(line, -width / 2, height).reverse()], true);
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
    const asphalt = surface('road', '#747c70');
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
          paintDeck(shade, width + 1.6, '#28373465');
          pointsAlong(line, 16 * metre, (x, y) => {
            if (!viewport.contains([x, y])) return;
            stroke(makePath([[x, y + .7], [x, y - rise]]), '#7a8173', 1.7);
            stroke(makePath([[x - .4, y + .5], [x - .4, y - rise]]), '#c2c5b4', .54);
          });
        }
        const edge = narrow.has(kind) ? .35 : aisles.has(kind) ? .65 : 1.25;
        paintDeck(deck, width + edge, rise ? '#91968c' : '#a5a38a', rise ? .69 : 0);
      }
      for (const { kind, width, deck, structure } of roads) {
        const pavement = narrow.has(kind) ? '#c1beaa' : aisles.has(kind) ? '#747a78'
          : structure === 'covered' ? '#58605f' : asphalt;
        paintDeck(deck, width, pavement);
      }
      if (!detail) continue;
      for (const { kind, width, lanes, oneWay, deck, start, end } of roads) {
        if (kind === 'crossing') {
          pointsAlong(deck, .85, (x, y, dx, dy) => {
            const half = width * .43;
            stroke(makePath([[x - dy * half, y + dx * half], [x + dy * half, y - dx * half]]), '#eeeddf', .33);
          });
          continue;
        }
        if (kind === 'path' || aisles.has(kind)) continue;
        const outer = width * .47;
        const laneWidth = (width - (kind === 'highway' ? .65 : .18) * metre) / lanes;
        const edge = rise ? '#d6d4c5' : '#cbd0c3';
        const markers = laneSegment(deck, start > 2 ? width * .54 : 0, end > 2 ? width * .54 : 0);
        if (lanes > 1 || rise || kind === 'service') {
          paintLine(markers, outer, edge, .18);
          paintLine(markers, -outer, edge, .18);
        }
        for (let i = 1; i < lanes; i++) {
          const opposing = !oneWay && i === Math.floor(lanes / 2);
          const offset = (i - lanes / 2) * laneWidth;
          paintLine(markers, offset, '#e4e4d8', opposing ? .24 : .19, opposing ? [3.5, 1.45] : [1.9, 2.1]);
        }
      }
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

  const airportGrain = scale >= 0.28 ? grain(textures.airportGrain) : null;
  for (const coords of scene.airport.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, '#c8cf96');
    stroke(path, '#899b6f', 2);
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
    stroke(path, '#76976e', width + 4);
    stroke(path, kind === 'river' ? '#61958d' : '#7da294', width);
  }
  for (const coords of scene.water.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, '#75a49a');
    stroke(path, '#608a76', 1.7);
  }

  function drawParking() {
    const lots = scene.parking.filter(([, coords]) => visible(coords));
    for (const [, coords] of lots) {
      const yard = makePath(points(coords), true);
      fill(yard, '#777e78');
      stroke(yard, '#b9bba8', .65);
    }
    if (!detail) return;
    const markings = parkingInView(visible);
    for (const [inferred] of markings) stroke(inferred, '#d0d0ba', .155);
    for (const [, mapped] of markings) {
      stroke(mapped, '#e1dfca', .19);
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
    fill(footprint, '#37453540');
    stroke(footprint, '#37453540', Math.max(1, elevation * 0.5));
    ctx.restore();

    const sides = ring.slice(1).map((end, index) => [ring[index], end]);
    sides.sort((a, b) => Math.max(a[0][1], a[1][1]) - Math.max(b[0][1], b[1][1]));
    for (const [[x, y], [endX, endY]] of sides) {
      fill(makePath([[x, y], [endX, endY], [endX, endY - elevation], [x, y - elevation]], true),
        endX > x ? '#a0a594' : '#687771');
      if (windows && detail) {
        for (const level of [.35, .62]) {
          const sill = elevation * level;
          const window = makePath([[x, y - sill], [endX, endY - sill]]);
          stroke(window, '#385a68', Math.min(1.65, elevation * .22));
          stroke(window, '#7198a5', Math.min(1.2, elevation * .15), [1.45, .26]);
        }
      }
    }
    fill(roofPath, roof);
    stroke(roofPath, '#6d796663', 0.75);
    return roofPath;
  }

  const roofs = ['#e1d7b8', '#cba58a', '#c8ceba', '#d9ddce', '#aab5a8'];
  const buildings = scene.buildings.filter(([, , coords]) => visible(coords));
  for (const [height, color, coords] of buildings) {
    const style = variation(...points(coords)[0]);
    const elevation = height > 0 ? height * metre * .73 : 1.8 + style * 2.1;
    const roof = /^#[a-f\d]{3}([a-f\d]{3})?$/i.test(color) ? color : roofs[Math.floor(style * roofs.length)];
    const roofPath = building(coords, elevation, roof, elevation >= 3.4);
    if (!detail || elevation < 2.2) continue;
    ctx.save();
    ctx.clip(roofPath);
    const roofBounds = L.bounds(offsetLine(points(coords), 0, elevation));
    const { x, y } = roofBounds.min;
    const size = roofBounds.getSize();
    for (let stripe = y + 1; stripe < y + size.y; stripe += 3.1) {
      stroke(makePath([[x, stripe], [x + size.x, stripe]]), '#52625a30', .24);
    }
    ctx.restore();
  }

  const apronSurface = surface('apron', '#adb09d');
  for (const coords of airport.aprons.filter(visible)) {
    const path = makePath(points(coords), true);
    fill(path, apronSurface);
    stroke(path, '#969782', 1.05);
  }

  const taxiways = scene.taxiways.filter(([, , coords]) => visible(coords))
    .map(([ref, width, coords]) => ({ ref, width: width * metre, line: points(coords) }));
  const taxiSurface = surface('taxiway', '#626c64');
  for (const { line, width } of taxiways) fill(stripPath(line, width + 2.8), '#8f937c');
  for (const { line, width } of taxiways) fill(stripPath(line, width + .6), '#414c49');
  for (const { line, width } of taxiways) fill(stripPath(line, width), taxiSurface);
  for (const { line, width, ref } of taxiways) {
    if (detail && ref) {
      stroke(makePath(offsetLine(line, width * .445)), '#bdad7338', .22);
      stroke(makePath(offsetLine(line, -width * .445)), '#bdad7338', .22);
    }
    stroke(makePath(line), '#263632', .75);
    stroke(makePath(line), '#dfb84e', detail ? .49 : .82);
  }

  function lamp(x, y, color, strength) {
    dot(x, y, strength * 1.95, color + '26');
    dot(x, y, strength, color);
    dot(x - strength * .18, y - strength * .22, strength * .37, '#f6ffef');
  }

  if (detail) {
    for (const { ref, width, line } of taxiways) {
      if (!ref) continue;
      pointsAlong(line, 11 * metre, (x, y) => {
        if (viewport.contains([x, y])) lamp(x, y, '#65d8a1', .42);
      });
      for (const side of [-1, 1]) {
        pointsAlong(offsetLine(line, side * width * .54), 24 * metre, (x, y) => {
          if (viewport.contains([x, y])) lamp(x, y, '#78b6ec', .44);
        });
      }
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
      stroke(makePath([[-4.2, offset], [4.2, offset]]), '#ffd06a', .22, offset > 0 ? [.48, .40] : []);
    }
    ctx.restore();
  }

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
    ctx.fillStyle = '#a14b48c7';
    ctx.fillRect(-2.85, 2.45, 3.05, 2.15);
    ctx.fillStyle = '#d5c7ad';
    ctx.fillRect(-2.1, 2.97, 1.5, 1.05);
    const clearance = makePath([[-8.6, 2.25], [-4.7, 6.7], [1.4, 6.7]]);
    stroke(clearance, '#e9ead566', .26);
    for (let i = 0; i < 5; i++) {
      stroke(makePath([[-7.9 + i * .63, 3.0 + i * .7], [-6.8 + i * .64, 2.5 + i * .7]]), '#e9ead57e', .20);
    }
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
    stroke(path, '#e2e2d4', detail ? .89 : 1.4, [9, 11]);

    for (const side of [-1, 1]) {
      const edge = offsetLine(line, width * .47 * side);
      if (detail) stroke(makePath(edge), '#f1ead188', .38);
      pointsAlong(edge, 16, (x, y) => {
        if (viewport.contains([x, y])) lamp(x, y, '#e8dcae', .48);
      });
    }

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
      dot(x, y, .9, '#65756c');
      lamp(x, y, '#fff1ad', .64);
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
    const rise = 3.4;
    const shadow = ring.map(([x, y]) => [x + rise * .84, y + rise * .56]);
    fill(stripPath(shadow, 2.9), '#34443b64');
    ctx.lineCap = 'butt';
    const shell = stripPath(ring, 2.5, rise);
    fill(stripPath(ring, 2.75, rise - .72), '#576970');
    fill(shell, '#cdd4d0');
    stroke(shell, '#495c61', .30);
    const leftRail = makePath(offsetLine(ring, -.86, rise));
    stroke(leftRail, '#e6e7da', .20);
    if (detail) {
      const joints = new Path2D();
      pointsAlong(ring, .82, (x, y, dx, dy) => {
        joints.moveTo(x + dy * .96, y - dx * .96 - rise);
        joints.lineTo(x - dy * .96, y + dx * .96 - rise);
      });
      stroke(joints, '#80918e7d', .17);
      pointsAlong(ring, 5.8, (x, y) => {
        stroke(makePath([[x, y - .1], [x, y - rise + .32]]), '#647376', .48);
        dot(x, y, .53, '#485959');
      });
    }
    const [x, y] = ring.at(-1);
    dot(x + .53, y + .28, 1.05, '#34443b68');
    dot(x, y - rise + .26, 1.48, '#62767a');
    dot(x, y - rise, 1.39, '#c7d1cb');
    dot(x, y - rise, .71, '#96a9a7');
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
