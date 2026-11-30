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
