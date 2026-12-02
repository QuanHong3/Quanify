import { describe, expect, it } from "vitest";
import {
  CENTER,
  MAX_R,
  ME_R,
  MIN_R,
  STAGE,
  clampToStage,
  defaultPosition,
  orbitDistance,
  radiusFor,
  ringSlots,
} from "@/lib/map/layout";

describe("map layout", () => {
  it("sizes planets by what they hold, within limits", () => {
    expect(radiusFor(0)).toBe(MIN_R);
    expect(radiusFor(16)).toBeGreaterThan(radiusFor(4));
    expect(radiusFor(10_000)).toBe(MAX_R);
  });

  it("gives each theme a stable default slot that doesn't depend on the others", () => {
    expect(defaultPosition(3)).toEqual(defaultPosition(3));
    expect(defaultPosition(0)).not.toEqual(defaultPosition(1));
  });

  it("keeps default slots clear of ME and of each other, and on the stage", () => {
    const spots = Array.from({ length: 28 }, (_, i) => defaultPosition(i));
    for (let i = 0; i < spots.length; i++) {
      const a = spots[i];
      expect(Math.hypot(a.x - CENTER.x, a.y - CENTER.y)).toBeGreaterThan(ME_R + MAX_R);
      expect(a.x - MAX_R).toBeGreaterThanOrEqual(0);
      expect(a.x + MAX_R).toBeLessThanOrEqual(STAGE.width);
      expect(a.y + MAX_R).toBeLessThanOrEqual(STAGE.height);
      for (let j = i + 1; j < Math.min(spots.length, 18); j++) {
        if (i >= 18) continue;
        const b = spots[j];
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(MIN_R * 2);
      }
    }
  });

  it("puts each default planet on the orbit it was assigned", () => {
    const p = defaultPosition(0);
    expect(orbitDistance(p.x, p.y)).toBeCloseTo(230);
  });

  it("clamps a dragged planet back onto the stage", () => {
    const p = clampToStage(-50, 5000, 30);
    expect(p.x).toBeGreaterThanOrEqual(30);
    expect(p.y).toBeLessThanOrEqual(STAGE.height - 30);
  });

  it("never lets a planet sit on top of the centre planet", () => {
    const p = clampToStage(CENTER.x + 3, CENTER.y, 30);
    expect(Math.hypot(p.x - CENTER.x, p.y - CENTER.y)).toBeGreaterThanOrEqual(ME_R + 30);
  });

  it("starts ring slots at the top", () => {
    const [first] = ringSlots(4, 0, 0, 10);
    expect(first.x).toBeCloseTo(0);
    expect(first.y).toBeCloseTo(-10);
  });
});
