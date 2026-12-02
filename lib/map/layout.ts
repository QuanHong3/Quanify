/**
 * Pure layout maths for the map. No DOM, so it is easy to test.
 *
 * The map is a solar system on a fixed stage: ME sits in the centre and every
 * theme is a planet on an orbit around it. A theme the owner has dragged keeps
 * its saved position; the rest take default slots on the orbits, in creation
 * order, so a planet never moves unless the owner moves it.
 */

export const STAGE = { width: 1200, height: 860 } as const;
export const CENTER = { x: STAGE.width / 2, y: STAGE.height / 2 } as const;
/** The orbits are drawn as tilted circles: ellipses this much flatter than wide. */
export const TILT = 0.7;
export const ME_R = 64;

export const MIN_R = 26;
export const MAX_R = 66;
const GROWTH = 7;

/** Planet radius: area grows with what the theme holds, so radius grows with its square root. */
export function radiusFor(weight: number): number {
  return Math.min(MAX_R, MIN_R + GROWTH * Math.sqrt(Math.max(0, weight)));
}

/** Default orbits: distance from ME, how many planets fit, and where the first one sits. */
const ORBITS = [
  { d: 230, slots: 4, start: -135 },
  { d: 340, slots: 6, start: -150 },
  { d: 450, slots: 8, start: -112.5 },
  { d: 520, slots: 10, start: -99 },
] as const;

/** The default place for the n-th theme (creation order), before the owner moves it. */
export function defaultPosition(index: number): { x: number; y: number } {
  let i = Math.max(0, index);
  for (const orbit of ORBITS) {
    if (i < orbit.slots) return onOrbit(orbit.d, orbit.start + (i * 360) / orbit.slots);
    i -= orbit.slots;
  }
  // Past every default slot: keep circling the outer orbit, nudged so they don't stack exactly.
  const outer = ORBITS[ORBITS.length - 1];
  return onOrbit(outer.d, outer.start + 360 / outer.slots / 2 + i * 23);
}

/** A point on a tilted orbit at a distance and angle (degrees, 0 = right, -90 = top). */
export function onOrbit(d: number, degrees: number): { x: number; y: number } {
  const a = (degrees * Math.PI) / 180;
  return { x: CENTER.x + d * Math.cos(a), y: CENTER.y + d * TILT * Math.sin(a) };
}

/** How far a point is from ME, measured along the tilted orbit (so its orbit passes through it). */
export function orbitDistance(x: number, y: number): number {
  return Math.hypot(x - CENTER.x, (y - CENTER.y) / TILT);
}

/** Keep a planet of radius r (plus its label underneath) on the stage and off the centre planet. */
export function clampToStage(x: number, y: number, r: number): { x: number; y: number } {
  const pad = 12;
  const keepOut = ME_R + r + 24;
  const dx = x - CENTER.x;
  const dy = y - CENTER.y;
  const d = Math.hypot(dx, dy);
  if (d < keepOut) {
    const ux = d < 0.01 ? 1 : dx / d;
    const uy = d < 0.01 ? 0 : dy / d;
    x = CENTER.x + ux * keepOut;
    y = CENTER.y + uy * keepOut;
  }
  return {
    x: Math.min(STAGE.width - r - pad, Math.max(r + pad, x)),
    y: Math.min(STAGE.height - r - 40, Math.max(r + pad, y)),
  };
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
