import { pathToFileURL } from 'node:url';

function inside([x, y], ring) {
  let contained = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j];
    const [bx, by] = ring[i];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) contained = !contained;
  }
  return contained;
}

function distanceToSegmentSquared([x, y], { start, end, length }) {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const fraction = Math.max(0, Math.min(1, ((x - start[0]) * dx + (y - start[1]) * dy) / (length * length)));
  return (x - start[0] - fraction * dx) ** 2 + (y - start[1] - fraction * dy) ** 2;
}

function segmentsInLot(aisles, ring, margin) {
  const xs = ring.map(([x]) => x);
  const ys = ring.map(([, y]) => y);
  const left = Math.min(...xs) - margin;
  const right = Math.max(...xs) + margin;
  const top = Math.min(...ys) - margin;
  const bottom = Math.max(...ys) + margin;
  const segments = [];
  for (const { points, width } of aisles) {
    for (let i = 1; i < points.length; i++) {
      const start = points[i - 1];
      const end = points[i];
      const [ax, ay] = start;
      const [bx, by] = end;
      if (Math.max(ax, bx) < left || Math.min(ax, bx) > right || Math.max(ay, by) < top || Math.min(ay, by) > bottom) continue;
      const length = Math.hypot(bx - ax, by - ay);
      if (length > 0) segments.push({ start, end, length, width });
    }
  }
  return segments;
}

// Work in the ground plane so that pitch never changes the angle of a bay
// relative to its aisle. Mapped space outlines take precedence over inference.
export function parkingBays(ring, aisles, mappedCenters, orientation, unitsPerMetre) {
  const metre = unitsPerMetre;
  const pitch = (orientation === 'parallel' ? 6.0 : orientation === 'diagonal' ? 3.35 : 2.65) * metre;
  const depth = (orientation === 'parallel' ? 2.55 : 4.9) * metre;
  const stagger = orientation === 'diagonal' ? depth * .55 : 0;
  const segments = segmentsInLot(aisles, ring, 9 * metre);
  const bays = [];
  const occupied = [...mappedCenters];
  const clearance = (2.55 * metre) ** 2;

  for (const segment of segments) {
    const { start, end, length, width } = segment;
    if (length < pitch * 1.65) continue;
    const dx = (end[0] - start[0]) / length;
    const dy = (end[1] - start[1]) / length;
    const edge = width / 2 + .28 * metre;
    for (let offset = pitch * .77; offset + pitch * .67 < length; offset += pitch) {
      for (const side of [-1, 1]) {
        const at = (longitudinal, lateral) => [
          start[0] + dx * (offset + longitudinal) - dy * side * (edge + lateral),
          start[1] + dy * (offset + longitudinal) + dx * side * (edge + lateral),
        ];
        const center = at(stagger / 2, depth / 2);
        if (!inside(center, ring)) continue;
        const alreadyMarked = occupied.some(([x, y]) =>
          (x - center[0]) ** 2 + (y - center[1]) ** 2 < clearance);
        if (alreadyMarked) continue;
        const corners = [at(-pitch / 2, 0), at(-pitch / 2 + stagger, depth),
          at(pitch / 2 + stagger, depth), at(pitch / 2, 0)];
        if (!corners.every((point) => inside(point, ring))) continue;
        if (segments.some((other) => other !== segment &&
          [center, corners[1], corners[2]].some((point) => distanceToSegmentSquared(point, other) < (other.width / 2 + .15 * metre) ** 2))) continue;
        bays.push(corners);
        occupied.push(center);
      }
    }
  }
  return bays;
}

const metresPerLatitudeDegree = 111319.49;
const cellSize = .002;

function extent(ring) {
  const [firstX, firstY] = ring[0];
  let left = firstX, right = firstX, top = firstY, bottom = firstY;
  for (const [x, y] of ring) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return [left, top, right, bottom];
}

export function bakeParking(scene) {
  const [[south, west], [north]] = scene.bounds;
  const metresPerLongitudeDegree = metresPerLatitudeDegree * Math.cos(((south + north) / 2) * Math.PI / 180);
  const toGround = ([lat, lon]) => [(lon - west) * metresPerLongitudeDegree, (north - lat) * metresPerLatitudeDegree];
  const toCoordinates = ([x, y]) => [north - y / metresPerLatitudeDegree, west + x / metresPerLongitudeDegree]
    .map((coordinate) => Number(coordinate.toFixed(6)));

  const aisles = scene.roads.filter(([kind, , , , grade]) => kind === 'parking-aisle' && grade === 0)
    .map(([, width, , , , coordinates]) => ({ width, points: coordinates.map(toGround) }));
  const centers = scene.parkingSpaces.map((ring) => {
    const [left, top, right, bottom] = extent(ring.map(toGround));
    return [(left + right) / 2, (top + bottom) / 2];
  });

  const cells = new Map();
  function insert(outline, kind) {
    const [lat, lon] = outline[0];
    const key = `${Math.floor(lat / cellSize)}:${Math.floor(lon / cellSize)}`;
    if (!cells.has(key)) cells.set(key, { mapped: [], inferred: [], bounds: [lat, lon, lat, lon] });
    const cell = cells.get(key);
    const [south, west, north, east] = extent(outline);
    cell.bounds[0] = Math.min(cell.bounds[0], south);
    cell.bounds[1] = Math.min(cell.bounds[1], west);
    cell.bounds[2] = Math.max(cell.bounds[2], north);
    cell.bounds[3] = Math.max(cell.bounds[3], east);
    cell[kind].push(outline);
  }

  for (const ring of scene.parkingSpaces) insert(ring, 'mapped');
  for (const [orientation, coordinates] of scene.parking) {
    const lot = coordinates.map(toGround);
    const [left, top, right, bottom] = extent(lot);
    const nearbyCenters = centers.filter(([x, y]) => x > left - 3 && x < right + 3 && y > top - 3 && y < bottom + 3);
    for (const bay of parkingBays(lot, aisles, nearbyCenters, orientation, 1)) {
      insert(bay.map(toCoordinates), 'inferred');
    }
  }

  const parkingMarkings = [...cells.values()].map(({ bounds: [south, west, north, east], inferred, mapped }) =>
    [[[south, west], [north, west], [north, east], [south, east]], inferred, mapped]);
  const { parkingSpaces, ...data } = scene;
  return { ...data, parkingMarkings };
}

export function splitSceneDetail(bakedScene) {
  const { parkingMarkings = [], ...baseScene } = bakedScene;
  return { baseScene, detailScene: { parkingMarkings } };
}

// The Python extractor pipes its data through this step before writing scene.json.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fragments = [];
  for await (const chunk of process.stdin) fragments.push(chunk);
  const scene = JSON.parse(Buffer.concat(fragments).toString());
  process.stdout.write(JSON.stringify(bakeParking(scene)) + '\n');
}
