import { byTime } from "@/lib/domain/day";
import type { NoteWithContext } from "@/lib/domain/types";
import { fieldColor } from "@/lib/domain/format";
import styles from "./TodayOrbit.module.css";

interface Props {
  dayNumber: string;
  notes: NoteWithContext[];
  /** Ids of notes captured moments ago; they animate into orbit. */
  arrivingIds: string[];
}

const SIZE = 400;
const C = SIZE / 2;
const LABEL_LIMIT = 8;
/** Side room so field labels never clip at phone width. */
const PAD = 70;

function shorten(name: string, max = 13): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

/**
 * Today as a body in space; each note captured today is a moon in its field's hue.
 * Purely presentational: the full notes are listed beside it.
 */
export function TodayOrbit({ dayNumber, notes, arrivingIds }: Props) {
  const moons = [...notes].sort((a, b) => byTime(a.createdAt, b.createdAt));
  const ringR = moons.length > 12 ? 150 : 126;
  const showLabels = moons.length <= LABEL_LIMIT;
  const arriving = new Set(arrivingIds);

  const label =
    moons.length === 0
      ? "Today's orbit is empty so far."
      : `Today's orbit: ${moons.length} ${moons.length === 1 ? "note" : "notes"} in ${
          new Set(moons.map((m) => m.field.id)).size
        } ${new Set(moons.map((m) => m.field.id)).size === 1 ? "field" : "fields"}.`;

  return (
    <figure className={styles.figure}>
      <svg viewBox={`${-PAD} 0 ${SIZE + PAD * 2} ${SIZE}`} className={styles.svg} role="img" aria-label={label}>
        <defs>
          <radialGradient id="today-body" cx="36%" cy="32%" r="72%">
            <stop offset="0" stopColor="#3b5a60" />
            <stop offset="0.6" stopColor="#15252a" />
            <stop offset="1" stopColor="#070d10" />
          </radialGradient>
        </defs>

        {/* chart grid: faint cross-hairs and a far ring */}
        <line x1={C} y1={12} x2={C} y2={SIZE - 12} className={styles.grid} />
        <line x1={12} y1={C} x2={SIZE - 12} y2={C} className={styles.grid} />
        <circle cx={C} cy={C} r={186} className={styles.grid} />

        <circle cx={C} cy={C} r={ringR} className={styles.ring} />

        <circle cx={C} cy={C} r={54} fill="url(#today-body)" className={styles.body} />
        <text x={C} y={C - 8} textAnchor="middle" className={styles.bodyKicker}>
          TODAY
        </text>
        <text x={C} y={C + 26} textAnchor="middle" className={styles.bodyNumber}>
          {dayNumber}
        </text>

        {moons.map((note, i) => {
          const angle = -Math.PI / 2 + (i / Math.max(moons.length, 1)) * Math.PI * 2;
          const x = C + ringR * Math.cos(angle);
          const y = C + ringR * Math.sin(angle);
          const lx = C + (ringR + 18) * Math.cos(angle);
          const ly = C + (ringR + 18) * Math.sin(angle);
          const cos = Math.cos(angle);
          const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
          const dy = Math.sin(angle) < -0.8 ? -4 : Math.sin(angle) > 0.8 ? 12 : 4;
          return (
            <g
              key={note.id}
              className={arriving.has(note.id) ? styles.arriving : undefined}
              style={{ "--dx": `${C - x}px`, "--dy": `${C - y}px` } as React.CSSProperties}
            >
              <line x1={C} y1={C} x2={x} y2={y} className={styles.spoke} />
              <rect
                x={x - 6}
                y={y - 6}
                width={12}
                height={12}
                transform={`rotate(45 ${x} ${y})`}
                fill={fieldColor(note.field.colorIndex)}
              />
              {showLabels && (
                <text x={lx} y={ly + dy} textAnchor={anchor} className={styles.label}>
                  {shorten(note.field.name).toUpperCase()}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {moons.length === 0 && <figcaption className={styles.empty}>Nothing in orbit yet today.</figcaption>}
    </figure>
  );
}
