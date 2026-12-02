import { describe, expect, it } from "vitest";
import { addDays, dayKeyFor, isDayKey, isSealed } from "@/lib/domain/day";

describe("day keys", () => {
  it("uses the owner's time zone, not UTC", () => {
    // 18:30 UTC on Dec 1 is already Dec 2 in Vietnam (UTC+7).
    const instant = new Date("2026-12-01T18:30:00Z");
    expect(dayKeyFor(instant, "Asia/Ho_Chi_Minh")).toBe("2026-12-02");
    expect(dayKeyFor(instant, "UTC")).toBe("2026-12-01");
  });

  it("validates real calendar days only", () => {
    expect(isDayKey("2026-12-02")).toBe(true);
    expect(isDayKey("2026-02-30")).toBe(false);
    expect(isDayKey("2026-1-2")).toBe(false);
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("seals every day before today and nothing else", () => {
    expect(isSealed("2026-12-01", "2026-12-02")).toBe(true);
    expect(isSealed("2026-12-02", "2026-12-02")).toBe(false);
  });
});

import { byTime } from "@/lib/domain/day";
describe("byTime", () => {
  it("orders by instant across offset formats", () => {
    expect(byTime("2026-12-02T04:47:00Z", "2026-12-02T09:15:00+07:00")).toBeGreaterThan(0);
  });
});
