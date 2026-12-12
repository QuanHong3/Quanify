import type { DayKey } from "./types";

export const DEFAULT_TIME_ZONE = "Asia/Ho_Chi_Minh";

export function ownerTimeZone(): string {
  return process.env.OWNER_TIME_ZONE || DEFAULT_TIME_ZONE;
}

/** The owner's calendar day for an instant, as YYYY-MM-DD. */
export function dayKeyFor(instant: Date, timeZone: string = ownerTimeZone()): DayKey {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayKey(now: Date = new Date()): DayKey {
  return dayKeyFor(now);
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDayKey(value: string): value is DayKey {
  if (!DAY_PATTERN.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Shift a day key by whole days (calendar arithmetic, time-zone free). */
export function addDays(day: DayKey, delta: number): DayKey {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** A day is sealed once it is no longer today. Sealed days are read-only. */
export function isSealed(day: DayKey, today: DayKey = todayKey()): boolean {
  return day < today;
}

/** Order ISO timestamps by instant, whatever offset format they use. */
export function byTime(a: string, b: string): number {
  return Date.parse(a) - Date.parse(b);
}
