import { starPath } from "@/components/map/Planet";
import type { JourneyStep } from "@/lib/domain/types";
import { GOAL, skyOf } from "./geometry";
import styles from "./journeys.module.css";

/** A small, still picture of a journey's constellation, for the list of journeys. */
export function MiniSky({ steps }: { steps: JourneyStep[] }) {
  const sky = skyOf(steps, 44, 30, 18);
  const done = new Map(steps.map((s) => [s.id, s.doneAt !== null]));
  return (
    <svg className={styles.mini} viewBox={`0 0 ${sky.width} ${sky.height}`} aria-hidden="true">
      {sky.stars.map((s) => {
        const to = s.to ? sky.byId.get(s.to) : null;
        return to ? (
          <line key={`l-${s.id}`} x1={s.x} y1={s.y} x2={to.x} y2={to.y} className={done.get(s.id) ? styles.lineLit : styles.line} />
        ) : null;
      })}
      {sky.stars.map((s) =>
        s.id === GOAL ? (
          <path key={s.id} d={starPath(s.x, s.y, 9)} className={styles.goalStar} />
        ) : (
          <path key={s.id} d={starPath(s.x, s.y, 5)} className={done.get(s.id) ? styles.starLit : styles.star} />
        ),
      )}
    </svg>
  );
}
