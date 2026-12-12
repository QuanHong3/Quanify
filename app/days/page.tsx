import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { PastDays } from "@/components/PastDays";
import { getRepository } from "@/lib/data/space";
import { addDays, todayKey } from "@/lib/domain/day";
import type { DayKey } from "@/lib/domain/types";
import styles from "./days.module.css";

export const dynamic = "force-dynamic";

/** How far back the archive reaches; years of daily use fit. */
const MAX_DAYS = 2000;

const monthName = (month: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-15T12:00:00Z`),
  );
const monthShort = (month: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));

/** Every sealed day, one month at a time, so the past stays easy to reread. */
export default async function DaysPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const repo = await getRepository();
  if (!(await repo.findSelfTheme())) redirect("/welcome");
  const today = todayKey();
  const all = await repo.listRecentDays(today, MAX_DAYS);

  // Months that hold at least one day, newest first.
  const months = [...new Set(all.map((d) => d.day.slice(0, 7)))];
  const asked = (await searchParams).month ?? "";
  const month = months.includes(asked) ? asked : months[0];
  const days = month ? all.filter((d) => d.day.startsWith(month)) : [];
  const notes = days.length
    ? await repo.listNotes({ from: days.at(-1)!.day as DayKey, to: days[0].day as DayKey })
    : [];
  const yesterday = addDays(today, -1);

  // Months grouped by year for the picker.
  const years = new Map<string, string[]>();
  for (const m of months) years.set(m.slice(0, 4), [...(years.get(m.slice(0, 4)) ?? []), m]);

  return (
    <>
      <TopBar current="days" />
      <main className={styles.main}>
        <header className={styles.head}>
          <h1 className={styles.title}>Every day so far</h1>
          <p className={styles.lede}>
            {all.length === 0
              ? "No sealed days yet. Tomorrow, today will be here, closed and readable."
              : `${all.length} ${all.length === 1 ? "day" : "days"} written. Today stays on Today until it closes.`}
          </p>
        </header>

        {months.length > 1 && (
          <nav className={styles.months} aria-label="Months">
            {[...years].map(([year, ms]) => (
              <div key={year} className={styles.year}>
                <span className={styles.yearName}>{year}</span>
                {ms.map((m) => (
                  <Link
                    key={m}
                    href={`/days?month=${m}`}
                    className={styles.month}
                    aria-current={m === month ? "page" : undefined}
                  >
                    {monthShort(m)}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        )}

        {month && (
          <section aria-labelledby="month-heading">
            <h2 id="month-heading" className={styles.h2}>
              {monthName(month)}
            </h2>
            <PastDays days={days} notes={notes} openFirst={days[0]?.day === yesterday} />
          </section>
        )}
      </main>
    </>
  );
}
