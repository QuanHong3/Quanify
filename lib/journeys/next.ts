import type { JourneyStep } from "@/lib/domain/types";
import { layoutJourney } from "./layout";

/**
 * The step to walk next: an unticked step with nothing unticked still before it.
 * When several are open, the one furthest from the goal comes first (it is where
 * the way begins), then the oldest. Null when there are no steps or all are ticked.
 */
export function nextStep(steps: JourneyStep[]): JourneyStep | null {
  const open = steps.filter((s) => !s.doneAt);
  if (open.length === 0) return null;
  const depth = new Map(layoutJourney(steps).stars.map((s) => [s.id, s.depth]));
  const blocked = new Set(open.map((s) => s.leadsTo).filter((id): id is string => !!id));
  const ready = open.filter((s) => !blocked.has(s.id));
  const pool = ready.length ? ready : open;
  return (
    [...pool].sort(
      (a, b) => (depth.get(b.id) ?? 0) - (depth.get(a.id) ?? 0) || a.createdAt.localeCompare(b.createdAt),
    )[0] ?? null
  );
}
