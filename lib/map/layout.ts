/**
 * Pure layout maths for the map. No DOM, so it is easy to test.
 *
 * The map is a solar system: QUAN sits in the centre and every theme is a
 * planet on its own orbit around it. Positions are offsets from the centre.
 * A theme the owner has dragged keeps its saved offset; the rest take default
 * places in creation order, so a planet never moves unless the owner moves it.
 * Adding themes adds outer orbits, and the stage zooms out to fit them.
 */

export interface Offset {
  x: number;
  y: number;
}

/** The orbits are drawn as tilted circles: ellipses this much flatter than wide. */
export const TILT = 0.7;
export const ME_R = 64;

/** Planet sizes stay in this range, always smaller than the centre planet. */
export const MIN_R = 16;
export const MAX_R = 46;
/** Each note, file or lesson counts as this many words, so many short notes still add up. */
export const WORDS_PER_ITEM = 25;

/** The smallest stage, at the 1200 × 860 shape the map is drawn for. */
export const BASE_STAGE = { width: 1200, height: 860 } as const;

const FIRST_ORBIT = 180;
const ORBIT_GAP = 48;
const GOLDEN_DEG = 137.508;
const START_DEG = -116;

/** How much is invested in a theme: its words, plus a share for every note, file and lesson. */
export function investment(c: { words: number; notes: number; lessons: number; captured: number }): number {
  return c.words + WORDS_PER_ITEM * (c.notes + c.lessons + c.captured);
}

/**
 * Planet sizes, relative to each other, inside a fixed range: the theme with
 * the most invested is MAX_R, an empty one is MIN_R, and between them the
 * planet's area grows with what it holds. Every planet stays smaller than
 * the centre planet.
 */
export function relativeRadii(weights: number[]): number[] {
  const most = Math.max(0, ...weights);
  if (most === 0) return weights.map(() => (MIN_R + MAX_R) / 2);
  return weights.map((w) => {
    const share = Math.max(0, w) / most;
    return Math.sqrt(MIN_R ** 2 + (MAX_R ** 2 - MIN_R ** 2) * share);
  });
}

/** The orbit (distance from the centre, along the tilt) of the n-th theme, in creation order. */
export function orbitFor(index: number): number {
  return FIRST_ORBIT + Math.max(0, index) * ORBIT_GAP;
}

/** The default place for the n-th theme: alone on its own orbit, turned a golden angle from the last. */
export function defaultOffset(index: number): Offset {
  return onOrbit(orbitFor(index), START_DEG + Math.max(0, index) * GOLDEN_DEG);
}

/** A point on a tilted orbit at a distance and angle (degrees, 0 = right, -90 = top). */
export function onOrbit(d: number, degrees: number): Offset {
  const a = (degrees * Math.PI) / 180;
  return { x: d * Math.cos(a), y: d * TILT * Math.sin(a) };
}

/** How far an offset is from the centre, measured along the tilt (so its orbit passes through it). */
export function orbitDistance(o: Offset): number {
  return Math.hypot(o.x, o.y / TILT);
}

/** The stage that holds every planet: the base shape, scaled up (zoomed out) when orbits outgrow it. */
export function stageFor(offsets: Offset[], radii: number[]): { width: number; height: number; scale: number } {
  let scale = 1;
  offsets.forEach((o, i) => {
    const d = Math.max(orbitDistance(o), Math.hypot(o.x, o.y));
    const r = radii[i] ?? MAX_R;
    scale = Math.max(scale, (d + r + 60) / (BASE_STAGE.width / 2), (d * TILT + r + 70) / (BASE_STAGE.height / 2));
  });
  return { width: BASE_STAGE.width * scale, height: BASE_STAGE.height * scale, scale };
}

/** Keep a planet of radius r (and its label, above or below it) on a stage, and off the centre planet. */
export function clampOffset(o: Offset, r: number, stage: { width: number; height: number }): Offset {
  let { x, y } = o;
  const keepOut = ME_R + r + 24;
  const d = Math.hypot(x, y);
  if (d < keepOut) {
    const ux = d < 0.01 ? 1 : x / d;
    const uy = d < 0.01 ? 0 : y / d;
    x = ux * keepOut;
    y = uy * keepOut;
  }
  const halfW = stage.width / 2 - r - 12;
  const top = stage.height / 2 - r - 40;
  const bottom = stage.height / 2 - r - 40;
  return { x: Math.min(halfW, Math.max(-halfW, x)), y: Math.min(bottom, Math.max(-top, y)) };
}

export interface OrbitSlot {
  x: number;
  y: number;
  angle: number;
}

/** Evenly spaced positions on a ring around (cx, cy), starting at the top. */
export function ringSlots(count: number, cx: number, cy: number, r: number, offset = 0): OrbitSlot[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + offset + (i / Math.max(count, 1)) * Math.PI * 2;
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle), angle };
  });
}
