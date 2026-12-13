import { NoteItem } from "@/components/NoteItem";
import { clockTime, shortDate, themeColor } from "@/lib/domain/format";
import type { Day, NoteWithContext } from "@/lib/domain/types";
import Link from "next/link";
import styles from "./PastDays.module.css";

export function noteProps(note: NoteWithContext) {
  return {
    note,
    time: clockTime(note.createdAt),
    hue: themeColor(note.theme.colorIndex),
    annotationDates: Object.fromEntries(note.annotations.map((a) => [a.id, shortDate(a.day)])),
  };
}

/**
 * Sealed days, newest first: the direction, a diamond per note in its theme's
 * hue, and when opened, that evening's reflection and the notes themselves.
 */
export function PastDays({
  days,
  notes,
  openFirst = true,
  journals = {},
}: {
  days: Day[];
  notes: NoteWithContext[];
  openFirst?: boolean;
  /** Journal page ids by day, for days that have one. */
  journals?: Record<string, string>;
}) {
  return (
    <ol className={styles.days}>
      {days.map((d, i) => {
        const dayNotes = notes.filter((n) => n.day === d.day);
        return (
          <li key={d.day} id={`day-${d.day}`} className={styles.day}>
            <details open={openFirst && i === 0}>
              <summary className={styles.daySummary}>
                <span className={styles.dayName}>{shortDate(d.day)}</span>
                <span className={styles.dayDirection}>
                  {d.direction ? `“${d.direction}”` : journals[d.day] ? "A journal page" : "No direction written"}
                </span>
                <span className={styles.dayHues} aria-label={`${dayNotes.length} notes`}>
                  {dayNotes.map((n) => (
                    <svg key={n.id} aria-hidden="true" viewBox="0 0 10 10" width="8" height="8">
                      <rect x="1.5" y="1.5" width="7" height="7" transform="rotate(45 5 5)" fill={themeColor(n.theme.colorIndex)} />
                    </svg>
                  ))}
                </span>
              </summary>
              {d.reflection && (
                <p className={styles.reflection}>
                  <span className={styles.reflectionLabel}>That evening</span>
                  {d.reflection}
                </p>
              )}
              {journals[d.day] && (
                <p className={styles.journalLink}>
                  <Link href={`/doc/${journals[d.day]}`}>Read that day&rsquo;s journal</Link>
                </p>
              )}
              {dayNotes.length === 0 ? (
                <p className={styles.quiet}>No notes this day.</p>
              ) : (
                <ul className={styles.list}>
                  {dayNotes.map((n) => (
                    <NoteItem key={n.id} {...noteProps(n)} />
                  ))}
                </ul>
              )}
            </details>
          </li>
        );
      })}
    </ol>
  );
}
