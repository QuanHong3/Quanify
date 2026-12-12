import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { TodayOrbit } from "@/components/TodayOrbit";
import { DirectionForm } from "@/components/DirectionForm";
import { ReflectionForm } from "@/components/ReflectionForm";
import { CaptureForm } from "@/components/CaptureForm";
import { NoteItem } from "@/components/NoteItem";
import { getRepository } from "@/lib/data/space";
import { addDays, todayKey } from "@/lib/domain/day";
import { clockTime, themeColor, longDate, shortDate, weekday } from "@/lib/domain/format";
import type { NoteWithContext } from "@/lib/domain/types";
import styles from "./today.module.css";

export const dynamic = "force-dynamic";

const LOOK_BACK_DAYS = 3;

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many.replace("{n}", String(n));
}
const ARRIVING_MS = 8000;

function noteProps(note: NoteWithContext) {
  return {
    note,
    time: clockTime(note.createdAt),
    hue: themeColor(note.theme.colorIndex),
    annotationDates: Object.fromEntries(note.annotations.map((a) => [a.id, shortDate(a.day)])),
  };
}

export default async function TodayPage() {
  const repo = (await getRepository());
  const today = todayKey();
  const found = await repo.findSelfTheme();
  // A new account names its centre planet first.
  if (!found) redirect("/welcome");
  const self = found;
  const [day, all, todayNotes, recentDays] = await Promise.all([
    repo.getDay(today),
    repo.listThemes(),
    repo.listNotes({ from: today, to: today }),
    repo.listRecentDays(today, LOOK_BACK_DAYS),
  ]);
  // Quan (notes about yourself) first, then the other themes.
  const themes = [self, ...all.filter((t) => !t.isSelf)];
  const oldest = recentDays.at(-1)?.day;
  const pastNotes = oldest ? await repo.listNotes({ from: oldest, to: addDays(today, -1) }) : [];

  const now = Date.now();
  const arrivingIds = todayNotes
    .filter((n) => now - new Date(n.createdAt).getTime() < ARRIVING_MS)
    .map((n) => n.id);

  return (
    <>
      <TopBar current="today" />
      <main className={styles.main}>
        <section className={styles.today} aria-labelledby="today-heading">
          <div className={styles.lead}>
            <h1 id="today-heading" className={styles.date}>
              {weekday(today)}, {longDate(today)}
            </h1>
            {recentDays[0] && (
              <p className={styles.lastTime}>
                {recentDays[0].day === addDays(today, -1) ? "Yesterday" : `On ${shortDate(recentDays[0].day)}`}{" "}
                {recentDays[0].direction
                  ? `you moved toward “${recentDays[0].direction}”.`
                  : plural(
                      pastNotes.filter((n) => n.day === recentDays[0].day).length,
                      "you captured one note.",
                      "you captured {n} notes.",
                    )}{" "}
                <a href="#past-heading">Read the last few days</a>
              </p>
            )}
            <DirectionForm direction={day.direction} />
          </div>
          <div className={styles.orbit}>
            <TodayOrbit dayNumber={today.slice(8).replace(/^0/, "")} notes={todayNotes} arrivingIds={arrivingIds} />
          </div>
        </section>

        <div className={styles.columns}>
          <section className={styles.capture} aria-label="Capture a note">
            <CaptureForm themes={themes} lastThemeId={todayNotes[0]?.themeId ?? null} />
          </section>

          <section className={styles.notes} aria-labelledby="today-notes">
            <h2 id="today-notes" className={styles.h2}>
              Captured today
            </h2>
            {todayNotes.length === 0 ? (
              <p className={styles.quiet}>Nothing yet. Whatever you write today lands here.</p>
            ) : (
              <ul className={styles.list}>
                {todayNotes.map((n) => (
                  <NoteItem key={n.id} {...noteProps(n)} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className={styles.evening} aria-label="Evening reflection">
          <ReflectionForm reflection={day.reflection} />
        </section>

        <section className={styles.past} aria-labelledby="past-heading">
          <h2 id="past-heading" className={styles.h2}>
            What you have been building
          </h2>
          {recentDays.length === 0 ? (
            <p className={styles.quiet}>
              No sealed days yet. Tomorrow, today will be here, closed and readable, for you to look back on.
            </p>
          ) : (
            <ol className={styles.days}>
              {recentDays.map((d) => {
                const notes = pastNotes.filter((n) => n.day === d.day);
                return (
                  <li key={d.day} className={styles.day}>
                    <details open={d.day === recentDays[0].day}>
                      <summary className={styles.daySummary}>
                        <span className={styles.dayName}>{shortDate(d.day)}</span>
                        <span className={styles.dayDirection}>
                          {d.direction ? `“${d.direction}”` : "No direction written"}
                        </span>
                        <span className={styles.dayHues} aria-label={`${notes.length} notes`}>
                          {notes.map((n) => (
                            <svg key={n.id} aria-hidden="true" viewBox="0 0 10 10" width="8" height="8">
                              <rect
                                x="1.5"
                                y="1.5"
                                width="7"
                                height="7"
                                transform="rotate(45 5 5)"
                                fill={themeColor(n.theme.colorIndex)}
                              />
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
                      {notes.length === 0 ? (
                        <p className={styles.quiet}>No notes this day.</p>
                      ) : (
                        <ul className={styles.list}>
                          {notes.map((n) => (
                            <NoteItem key={n.id} {...noteProps(n)} />
                          ))}
                        </ul>
                      )}
                    </details>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </main>
    </>
  );
}
