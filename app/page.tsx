import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { TodayOrbit } from "@/components/TodayOrbit";
import { DirectionForm } from "@/components/DirectionForm";
import { ReflectionForm } from "@/components/ReflectionForm";
import { CaptureForm } from "@/components/CaptureForm";
import { NoteItem } from "@/components/NoteItem";
import { PastDays, noteProps } from "@/components/PastDays";
import Link from "next/link";
import { DocEditor } from "@/components/DocEditor";
import { starPath } from "@/components/map/Planet";
import { journalPages, journalTitle } from "@/lib/journal/journal";
import { nextStep } from "@/lib/journeys/next";
import type { Doc } from "@/lib/domain/types";
import { dayKeyFor } from "@/lib/domain/day";
import { getRepository } from "@/lib/data/space";
import { addDays, todayKey } from "@/lib/domain/day";
import { clockTime, longDate, shortDate, weekday } from "@/lib/domain/format";
import styles from "./today.module.css";

export const dynamic = "force-dynamic";

const LOOK_BACK_DAYS = 3;
const GOALS_SHOWN = 3;

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many.replace("{n}", String(n));
}
const ARRIVING_MS = 8000;

export default async function TodayPage() {
  const repo = (await getRepository());
  const today = todayKey();
  const found = await repo.findSelfTheme();
  // A new account names its centre planet first.
  if (!found) redirect("/map");
  const self = found;
  const [day, all, todayNotes, recentDays, journals, journeys, steps] = await Promise.all([
    repo.getDay(today),
    repo.listThemes(),
    repo.listNotes({ from: today, to: today }),
    repo.listRecentDays(today, LOOK_BACK_DAYS),
    journalPages(repo),
    repo.listJourneys(),
    repo.listSteps(),
  ]);
  const todayJournal = journals.get(journalTitle(today));
  // Until something is written, today's page is only a blank sheet: it is made on the first save.
  const page: Doc = todayJournal ?? {
    id: "",
    themeId: self.id,
    folderId: null,
    title: journalTitle(today),
    body: "",
    kind: "note",
    shared: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const goals = journeys.slice(0, GOALS_SHOWN).map((j) => {
    const own = steps.filter((s) => s.journeyId === j.id);
    return { journey: j, next: nextStep(own), steps: own.length };
  });
  const journalByDay = Object.fromEntries(
    recentDays.flatMap((d) => {
      const page = journals.get(journalTitle(d.day));
      return page ? [[d.day, page.id]] : [];
    }),
  );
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
        <header className={styles.head}>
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
          <nav className={styles.toward} aria-label="Where you are heading">
            {goals.length === 0 ? (
              <p className={styles.towardNone}>
                No goal drawn yet. <Link href="/journeys">Where do you want to arrive?</Link>
              </p>
            ) : (
              <>
                <p className={styles.towardLead}>Heading toward</p>
                <ul className={styles.goals}>
                  {goals.map(({ journey, next, steps: count }) => (
                    <li key={journey.id}>
                      <Link href={`/journeys/${journey.id}`} className={styles.goal}>
                        <svg viewBox="-10 -10 20 20" aria-hidden="true" className={styles.goalStar}>
                          <path d={starPath(0, 0, 9)} />
                        </svg>
                        <span className={styles.goalName}>{journey.title}</span>
                        <span className={styles.goalNext}>
                          {next
                            ? `Next: ${next.title}`
                            : count === 0
                              ? "What has to be true just before it?"
                              : "Every step is lit."}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </nav>
        </header>

        <div className={styles.day}>
          <section id="journal" className={styles.page} aria-labelledby="today-heading">
            <DirectionForm direction={day.direction} />
            <div className={styles.sheet}>
              <DocEditor
                key={`journal-${today}`}
                doc={page}
                lastSaved={`${shortDate(dayKeyFor(new Date(page.updatedAt)))}, ${clockTime(page.updatedAt)}`}
                journal={{ day: today, showTitle: false }}
              />
            </div>
            <div className={styles.evening}>
              <ReflectionForm reflection={day.reflection} />
            </div>
          </section>

          <aside className={styles.side} aria-label="Learned today">
            <section className={styles.capture} aria-label="Keep something you learned">
              <CaptureForm themes={themes} lastThemeId={todayNotes[0]?.themeId ?? null} />
            </section>
            <section className={styles.notes} aria-labelledby="today-notes">
              <h2 id="today-notes" className={styles.h2}>
                Kept today
              </h2>
              <div className={styles.orbit}>
                <TodayOrbit dayNumber={today.slice(8).replace(/^0/, "")} notes={todayNotes} arrivingIds={arrivingIds} />
              </div>
              {todayNotes.length > 0 && (
                <ul className={styles.list}>
                  {todayNotes.map((n) => (
                    <NoteItem key={n.id} {...noteProps(n)} />
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>

        <section className={styles.past} aria-labelledby="past-heading">
          <h2 id="past-heading" className={styles.h2}>
            What you have been building
          </h2>
          {recentDays.length === 0 ? (
            <p className={styles.quiet}>
              No sealed days yet. Tomorrow, today will be here, closed and readable, for you to look back on.
            </p>
          ) : (
            <>
              <PastDays days={recentDays} notes={pastNotes} journals={journalByDay} />
              <p className={styles.more}>
                <Link href="/days" className="btn btn-quiet">
                  Every day so far
                </Link>
              </p>
            </>
          )}
        </section>
      </main>
    </>
  );
}
