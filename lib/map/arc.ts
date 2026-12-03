/**
 * A gently curved path from one point to another, for the lines the owner draws
 * between things. The curve keeps them apart from the straight spokes and ties.
 */
export function arcPath(x1: number, y1: number, x2: number, y2: number, bend = 0.18): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  // Control point pushed out sideways, always to the same side for a given direction.
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M ${r(x1)} ${r(y1)} Q ${r(cx)} ${r(cy)} ${r(x2)} ${r(y2)}`;
}

/**
 * Like arcPath, but bows away from a body at (ox, oy) so the line passes at least
 * `clear` from its centre instead of running behind it.
 */
export function arcAround(x1: number, y1: number, x2: number, y2: number, ox: number, oy: number, clear: number): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  // Unit normal to the chord, pointing away from the body.
  let nx = -(y2 - y1) / len;
  let ny = (x2 - x1) / len;
  const side = (mx - ox) * nx + (my - oy) * ny;
  if (side < 0) {
    nx = -nx;
    ny = -ny;
  }
  // A quadratic curve's middle sits halfway to its control point.
  const offset = Math.max(len * 0.22, 2 * (clear - Math.abs(side)));
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M ${r(x1)} ${r(y1)} Q ${r(mx + nx * offset)} ${r(my + ny * offset)} ${r(x2)} ${r(y2)}`;
}
