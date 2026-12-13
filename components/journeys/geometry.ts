import { layoutJourney, GOAL, type PlacedStar } from "@/lib/journeys/layout";
import type { JourneyStep } from "@/lib/domain/types";

export { GOAL };

/**
 * Pixel geometry for a journey's constellation, lying on its side: the goal on
 * the right, each step one column further left than the star it leads to, and
 * branches stacked in rows. Read left to right, it runs from now to the goal.
 */
export function skyOf(steps: JourneyStep[], col = 190, row = 96, pad = 80) {
  const { stars, columns, rows } = layoutJourney(steps);
  const width = (rows - 1) * col + pad * 2;
  const height = (Math.max(columns, 1) - 1) * row + pad * 2;
  const at = (s: PlacedStar) => ({ x: pad + (rows - 1 - s.depth) * col, y: pad + s.x * row });
  const byId = new Map(stars.map((s) => [s.id, { ...s, ...at(s) }]));
  return { stars: [...byId.values()], byId, width, height };
}

export const shorten = (text: string, max = 20) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** Break a title into at most two lines of about `width` characters, at spaces. */
export function twoLines(text: string, width = 22): string[] {
  if (text.length <= width) return [text];
  const cut = text.lastIndexOf(" ", width);
  const first = cut > 6 ? text.slice(0, cut) : text.slice(0, width);
  return [first, shorten(text.slice(first.length).trim(), width)];
}
