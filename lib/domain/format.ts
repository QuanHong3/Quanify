import type { DayKey } from "./types";
import { ownerTimeZone } from "./day";

const noon = (day: DayKey) => new Date(`${day}T12:00:00Z`);

export function weekday(day: DayKey): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(noon(day));
}

export function longDate(day: DayKey): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    noon(day),
  );
}

export function shortDate(day: DayKey): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    noon(day),
  );
}

export function clockTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: ownerTimeZone() }).format(
    new Date(iso),
  );
}

/** CSS custom property holding a theme's hue. */
export function themeColor(colorIndex: number): string {
  // The self theme (QUAN) has no place in the cycle: it keeps its own sky blue.
  if (colorIndex < 0) return "var(--quan)";
  return `var(--theme-${((colorIndex % 8) + 8) % 8})`;
}
