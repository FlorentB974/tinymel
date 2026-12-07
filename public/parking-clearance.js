const hulls = new WeakMap();
const EPSILON = 1e-7;

function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function halfHull(points) {
  const hull = [];
  for (const point of points) {
    while (hull.length > 1 && cross(hull.at(-2), hull.at(-1), point) <= 0) hull.pop();
    hull.push(point);
  }
  hull.pop();
  return hull;
}

function groundHull(art) {
  if (hulls.has(art)) return hulls.get(art);
  const unique = new Map();
  for (const { points } of art.faces) {
    for (const [x, y] of points) unique.set(`${x},${y}`, [x, y]);
  }
  const points = [...unique.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const hull = [...halfHull(points), ...halfHull(points.reverse())];
  hulls.set(art, hull);
  return hull;
}

function bounds(ring) {
  const box = { west: Infinity, east: -Infinity, south: Infinity, north: -Infinity };
  for (const [east, north] of ring) {
    box.west = Math.min(box.west, east);
    box.east = Math.max(box.east, east);
    box.south = Math.min(box.south, north);
    box.north = Math.max(box.north, north);
  }
  return box;
}

function contains([x, y], ring) {
  let inside = false;
  let [prevX, prevY] = ring.at(-1);
  for (const [nextX, nextY] of ring) {
    if ((prevY > y) !== (nextY > y) && x < prevX + (nextX - prevX) * (y - prevY) / (nextY - prevY)) {
      inside = !inside;
    }
    prevX = nextX;
    prevY = nextY;
  }
  return inside;
}

function onSegment([x, y], a, b) {
  return x >= Math.min(a[0], b[0]) - EPSILON && x <= Math.max(a[0], b[0]) + EPSILON
    && y >= Math.min(a[1], b[1]) - EPSILON && y <= Math.max(a[1], b[1]) + EPSILON;
}

function intersects(a, b, c, d) {
  const first = cross(a, b, c), second = cross(a, b, d);
  const third = cross(c, d, a), fourth = cross(c, d, b);
  if (first * second < 0 && third * fourth < 0) return true;
  return (Math.abs(first) <= EPSILON && onSegment(c, a, b))
    || (Math.abs(second) <= EPSILON && onSegment(d, a, b))
    || (Math.abs(third) <= EPSILON && onSegment(a, c, d))
    || (Math.abs(fourth) <= EPSILON && onSegment(b, c, d));
}

function overlaps(aircraft, footprint) {
  // Crossing edges or one whole polygon inside the other cover concave outlines.
  if (contains(aircraft[0], footprint) || contains(footprint[0], aircraft)) return true;
  let a = aircraft.at(-1);
  for (const b of aircraft) {
    let c = footprint.at(-1);
    for (const d of footprint) {
      if (intersects(a, b, c, d)) return true;
      c = d;
    }
    a = b;
  }
  return false;
}

// Find the first clear position along the stand lead-in. The reported center
// and building rings are expressed in a common local east/north metre plane.
export function parkingClearance(art, heading, footprints, maxSetback = 50, standHeading = heading) {
  if (!footprints.length || !Number.isFinite(heading) || !Number.isFinite(standHeading)
    || !Number.isFinite(maxSetback) || maxSetback <= 0) return 0;
  const angle = heading * Math.PI / 180;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const aircraft = groundHull(art).map(([x, y]) => [x * cos - y * sin, -x * sin - y * cos]);
  if (aircraft.length < 3) return 0;
  const box = bounds(aircraft);
  const buildings = footprints.filter((ring) => ring.length >= 3).map((ring) => ({ ring, box: bounds(ring) }));
  const standAngle = standHeading * Math.PI / 180;
  const backwardEast = -Math.sin(standAngle), backwardNorth = -Math.cos(standAngle);

  function blocked(setback) {
    const east = setback * backwardEast, north = setback * backwardNorth;
    let shifted;
    for (const building of buildings) {
      if (box.east + east < building.box.west || box.west + east > building.box.east
        || box.north + north < building.box.south || box.south + north > building.box.north) continue;
      shifted ??= aircraft.map(([x, y]) => [x + east, y + north]);
      if (overlaps(shifted, building.ring)) return true;
    }
    return false;
  }

  if (!blocked(0)) return 0;
  for (let step = 1; step <= Math.ceil(maxSetback); step++) {
    const setback = Math.min(step, maxSetback);
    // Leave a metre beyond first contact so rounding does not redraw the tip
    // against the wall. Also check the final point against neighbouring arms.
    if (!blocked(setback)) {
      const padded = Math.min(setback + 1, maxSetback);
      if (!blocked(padded)) return padded;
    }
  }
  return 0;
}
