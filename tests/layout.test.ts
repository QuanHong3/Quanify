import { describe, expect, it } from "vitest";
import { layoutSystem, radiusFor, ringSlots, MIN_R } from "@/lib/map/layout";

describe("map layout", () => {
  it("sizes planets by what they hold", () => {
    expect(radiusFor(0)).toBe(MIN_R);
    expect(radiusFor(16)).toBeGreaterThan(radiusFor(4));
  });

  it("never overlaps planets", () => {
    const bodies = Array.from({ length: 14 }, (_, i) => ({ id: `t${i}`, weight: (i * 7) % 30 }));
    const { placed } = layoutSystem(bodies);
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r);
      }
  });

  it("keeps every planet inside the canvas", () => {
    const { placed, width, height } = layoutSystem([{ id: "a", weight: 50 }, { id: "b", weight: 1 }]);
    for (const p of placed) {
      expect(p.x - p.r).toBeGreaterThanOrEqual(0);
      expect(p.y - p.r).toBeGreaterThanOrEqual(0);
      expect(p.x + p.r).toBeLessThanOrEqual(width);
      expect(p.y + p.r).toBeLessThanOrEqual(height);
    }
  });

  it("handles an empty system", () => {
    expect(layoutSystem([]).placed).toEqual([]);
  });

  it("starts ring slots at the top", () => {
    const [first] = ringSlots(4, 0, 0, 10);
    expect(first.x).toBeCloseTo(0);
    expect(first.y).toBeCloseTo(-10);
  });
});
