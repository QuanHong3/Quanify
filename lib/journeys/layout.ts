import type { JourneyStep } from "@/lib/domain/types";

export interface PlacedStar {
  /** A step id, or "goal". */
  id: string;
  x: number;
  y: number;
  /** Steps between this star and the goal: 0 for the goal itself. */
  depth: number;
  /** Where this star's line goes: a step id, "goal", or null for the goal. */
  to: string | null;
}

export const GOAL = "goal";

/**
 * Lays a journey out as a constellation that converges on its goal: the goal at
 * the top, each step one row below the star it leads to, and the steps that
 * lead to the same star spread side by side under it. Units are columns and
 * rows; the caller scales them. Steps whose chain is broken are treated as
 * leading to the goal, so nothing is ever lost from view.
 */
export function layoutJourney(steps: JourneyStep[]): { stars: PlacedStar[]; columns: number; rows: number } {
  const ids = new Set(steps.map((s) => s.id));
  const parentOf = (s: JourneyStep) => (s.leadsTo && ids.has(s.leadsTo) ? s.leadsTo : GOAL);
  const children = new Map<string, JourneyStep[]>();
  for (const s of steps) {
    const p = parentOf(s);
    children.set(p, [...(children.get(p) ?? []), s]);
  }

  const stars: PlacedStar[] = [];
  let nextColumn = 0;
  let rows = 1;
  const seen = new Set<string>();

  // Depth-first: leaves take the next free column; a star sits above the middle of the steps leading to it.
  const place = (id: string, depth: number, to: string | null): number => {
    seen.add(id);
    rows = Math.max(rows, depth + 1);
    const kids = (children.get(id) ?? []).filter((k) => !seen.has(k.id));
    let x: number;
    if (kids.length === 0) {
      x = nextColumn++;
    } else {
      const xs = kids.map((k) => place(k.id, depth + 1, id));
      x = (Math.min(...xs) + Math.max(...xs)) / 2;
    }
    stars.push({ id, x, y: depth, depth, to });
    return x;
  };
  place(GOAL, 0, null);

  // A loop (which the app never makes) would leave steps unplaced; hang them under the goal.
  for (const s of steps) if (!seen.has(s.id)) place(s.id, 1, GOAL);

  return { stars, columns: Math.max(1, nextColumn), rows };
}
