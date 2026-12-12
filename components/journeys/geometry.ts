import { layoutJourney, GOAL, type PlacedStar } from "@/lib/journeys/layout";
import type { JourneyStep } from "@/lib/domain/types";

export { GOAL };

/** Pixel geometry for a journey's constellation. */
export function skyOf(steps: JourneyStep[], col = 120, row = 112, pad = 70) {
  const { stars, columns, rows } = layoutJourney(steps);
  const width = Math.max(columns * col, col) + pad * 2 - col;
  const height = (rows - 1) * row + pad * 2;
  const at = (s: PlacedStar) => ({ x: pad + s.x * col, y: pad + s.y * row });
  const byId = new Map(stars.map((s) => [s.id, { ...s, ...at(s) }]));
  return { stars: [...byId.values()], byId, width, height };
}

export const shorten = (text: string, max = 20) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
