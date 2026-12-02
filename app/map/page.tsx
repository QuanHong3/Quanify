import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { NewThemeForm } from "@/components/map/NewThemeForm";
import { Planet, PlanetDefs } from "@/components/map/Planet";
import { getRepository } from "@/lib/data";
import { themeColor } from "@/lib/domain/format";
import { layoutSystem } from "@/lib/map/layout";
import styles from "./map.module.css";

export const metadata: Metadata = { title: "Map" };
export const dynamic = "force-dynamic";

function describe(c: { folders: number; notes: number; lessons: number; captured: number }): string {
  const parts = [
    [c.notes, "file", "files"],
    [c.lessons, "lesson", "lessons"],
    [c.folders, "folder", "folders"],
    [c.captured, "captured note", "captured notes"],
  ] as const;
  const text = parts.filter(([n]) => n > 0).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  return text.length ? text.join(", ") : "Empty";
}

export default async function MapPage() {
  const repo = getRepository();
  const [themes, counts] = await Promise.all([repo.listThemes(), repo.themeCounts()]);
  const countOf = new Map(counts.map((c) => [c.themeId, c]));
  const weight = (id: string) => {
    const c = countOf.get(id);
    return c ? c.notes + c.lessons + c.captured + c.folders : 0;
  };
  const { placed, width, height } = layoutSystem(themes.map((t) => ({ id: t.id, weight: weight(t.id) })));
  const byId = new Map(themes.map((t) => [t.id, t]));

  return (
    <>
      <TopBar current="map" />
      <main className={styles.main}>
        <h1 className="sr-only">Map of your themes</h1>

        {themes.length === 0 ? (
          <section className={styles.first} aria-labelledby="first-theme">
            <svg viewBox="0 0 200 200" className={styles.firstOrbit} aria-hidden="true">
              <circle cx="100" cy="100" r="92" className={styles.ringFar} />
              <circle cx="100" cy="100" r="58" className={styles.ring} />
              <circle cx="100" cy="100" r="4" fill="var(--star)" />
            </svg>
            <h2 id="first-theme" className={styles.question}>
              What is the first theme you want to map?
            </h2>
            <NewThemeForm autoFocus />
          </section>
        ) : (
          <>
            <section className={styles.system} aria-label="Your themes as planets">
              <svg
                viewBox={`0 0 ${Math.max(width, 420)} ${height}`}
                className={styles.systemSvg}
                style={{ aspectRatio: `${Math.max(width, 420)} / ${height}` }}
              >
                <PlanetDefs />
                {placed.map((p, i) => {
                  const theme = byId.get(p.id)!;
                  const hue = themeColor(theme.colorIndex);
                  return (
                    <Link
                      key={p.id}
                      href={`/map/${p.id}`}
                      className={styles.body}
                      style={{ "--i": i } as React.CSSProperties}
                      aria-label={`${theme.name}: ${describe(countOf.get(p.id) ?? { folders: 0, notes: 0, lessons: 0, captured: 0 })}`}
                    >
                      <circle cx={p.x} cy={p.y} r={p.r + 14} className={styles.orbitRing} />
                      <Planet cx={p.x} cy={p.y} r={p.r} hue={hue} />
                      <text x={p.x} y={p.y + p.r + 34} textAnchor="middle" className={styles.planetLabel}>
                        {theme.name.toUpperCase()}
                      </text>
                    </Link>
                  );
                })}
              </svg>
            </section>

            <div className={styles.under}>
              <section aria-labelledby="all-themes">
                <h2 id="all-themes" className={styles.h2}>
                  Themes
                </h2>
                <ul className={styles.themeList}>
                  {themes.map((t) => (
                    <li key={t.id}>
                      <Link href={`/map/${t.id}`} className={styles.themeRow}>
                        <svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12">
                          <circle cx="6" cy="6" r="5" style={{ fill: themeColor(t.colorIndex) }} />
                        </svg>
                        <span className={styles.themeName}>{t.name}</span>
                        <span className={styles.themeCount}>
                          {describe(countOf.get(t.id) ?? { folders: 0, notes: 0, lessons: 0, captured: 0 })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="new-theme" className={styles.newTheme}>
                <h2 id="new-theme" className={styles.h2}>
                  New theme
                </h2>
                <NewThemeForm />
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
