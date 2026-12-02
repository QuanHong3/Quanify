/**
 * Pure layout maths for the map. No DOM, so it is easy to test.
 */

export interface Body {
  id: string;
  /** How much the body holds; drives its radius. */
  weight: number;
}

export interface PlacedBody extends Body {
  x: number;
  y: number;
  r: number;
}

export const MIN_R = 22;
const GROWTH = 9;
const GAP = 64;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Planet radius: area grows with what the theme holds, so radius grows with its square root. */
export function radiusFor(weight: number): number {
  return MIN_R + GROWTH * Math.sqrt(Math.max(0, weight));
}

/**
 * Scatter planets on a golden-angle spiral, heaviest nearest the centre, then
 * push apart any pair that would overlap (labels need room below each body).
 */
export function layoutSystem(bodies: Body[]): { placed: PlacedBody[]; width: number; height: number } {
  const sorted = [...bodies].sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
  const radii = sorted.map((b) => radiusFor(b.weight));
  const step = (radii[0] ?? MIN_R) + GAP;

  const placed: PlacedBody[] = sorted.map((b, i) => {
    const dist = i === 0 ? 0 : step * Math.sqrt(i + 0.6);
    const angle = i * GOLDEN - Math.PI / 2;
    return { ...b, r: radii[i], x: dist * Math.cos(angle) * 1.25, y: dist * Math.sin(angle) };
  });

  // A few relaxation passes to remove overlaps.
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const need = a.r + b.r + GAP;
        if (dist < need) {
          const push = (need - dist) / 2;
          const ux = dx / dist;
          const uy = dy / dist;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }

  const margin = 90;
  const minX = Math.min(...placed.map((p) => p.x - p.r), 0) - margin;
  const maxX = Math.max(...placed.map((p) => p.x + p.r), 0) + margin;
  const minY = Math.min(...placed.map((p) => p.y - p.r), 0) - margin;
  const maxY = Math.max(...placed.map((p) => p.y + p.r), 0) + margin + 20;
  for (const p of placed) {
    p.x -= minX;
    p.y -= minY;
  }
  return { placed, width: maxX - minX, height: maxY - minY };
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
