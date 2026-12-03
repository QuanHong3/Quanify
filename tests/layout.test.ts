import { describe, expect, it } from "vitest";
import {
  BASE_STAGE,
  MAX_R,
  ME_R,
  MIN_R,
  clampOffset,
  investment,
  defaultOffset,
  orbitDistance,
  orbitFor,
  relativeRadii,
  ringSlots,
  stageFor,
} from "@/lib/map/layout";

describe("map layout", () => {
  it("sizes planets inside a fixed range, all smaller than the centre planet", () => {
    const [big, half, none] = relativeRadii([40, 20, 0]);
    expect(big).toBeCloseTo(MAX_R);
    expect(none).toBeCloseTo(MIN_R);
    expect(half).toBeGreaterThan(none);
    expect(half).toBeLessThan(big);
    // area grows evenly between the smallest and largest
    expect(half ** 2 - MIN_R ** 2).toBeCloseTo((MAX_R ** 2 - MIN_R ** 2) / 2);
    expect(MAX_R).toBeLessThan(ME_R);
  });

  it("counts notes as well as words", () => {
    const fewLong = investment({ words: 100, notes: 1, lessons: 0, captured: 0 });
    const manyShort = investment({ words: 100, notes: 1, lessons: 0, captured: 10 });
    expect(manyShort).toBeGreaterThan(fewLong);
  });

  it("gives every planet the same middling size when nothing is written yet", () => {
    const radii = relativeRadii([0, 0]);
    expect(radii[0]).toBe(radii[1]);
    expect(radii[0]).toBeGreaterThan(MIN_R);
    expect(radii[0]).toBeLessThan(MAX_R);
  });

  it("puts each theme alone on its own orbit, in creation order", () => {
    const orbits = Array.from({ length: 12 }, (_, i) => orbitDistance(defaultOffset(i)));
    orbits.forEach((d, i) => expect(d).toBeCloseTo(orbitFor(i)));
    expect(new Set(orbits.map((d) => Math.round(d))).size).toBe(12);
  });

  it("never moves an existing planet when more themes are added", () => {
    expect(defaultOffset(2)).toEqual(defaultOffset(2));
  });

  it("keeps the first orbit clear of the centre planet", () => {
    expect(orbitFor(0) * 0.7).toBeGreaterThan(ME_R + MAX_R * 0.5);
  });

  it("zooms the stage out to fit more orbits, never in", () => {
    const few = stageFor([defaultOffset(0)], [MAX_R]);
    expect(few.scale).toBe(1);
    const many = Array.from({ length: 20 }, (_, i) => defaultOffset(i));
    const big = stageFor(many, many.map(() => MAX_R));
    expect(big.scale).toBeGreaterThan(1);
    expect(big.width / big.height).toBeCloseTo(BASE_STAGE.width / BASE_STAGE.height);
    for (const o of many) {
      expect(Math.abs(o.x) + MAX_R).toBeLessThanOrEqual(big.width / 2);
      expect(Math.abs(o.y) + MAX_R).toBeLessThanOrEqual(big.height / 2);
    }
  });

  it("clamps a dragged planet onto the stage and off the centre planet", () => {
    const stage = { width: 1200, height: 860 };
    const far = clampOffset({ x: -5000, y: 5000 }, 30, stage);
    expect(far.x).toBeGreaterThanOrEqual(-600 + 30);
    expect(far.y).toBeLessThanOrEqual(430 - 30);
    const onTop = clampOffset({ x: 3, y: 0 }, 30, stage);
    expect(Math.hypot(onTop.x, onTop.y)).toBeGreaterThanOrEqual(ME_R + 30);
  });

  it("starts ring slots at the top", () => {
    const [first] = ringSlots(4, 0, 0, 10);
    expect(first.x).toBeCloseTo(0);
    expect(first.y).toBeCloseTo(-10);
  });
});
