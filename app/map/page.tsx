import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { NewThemeForm } from "@/components/map/NewThemeForm";
import { SolarMap, type MapPlanet } from "@/components/map/SolarMap";
import { getRepository } from "@/lib/data";
import { themeColor } from "@/lib/domain/format";
import { defaultPosition, radiusFor } from "@/lib/map/layout";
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

const NONE = { folders: 0, notes: 0, lessons: 0, captured: 0 };

export default async function MapPage() {
  const repo = getRepository();
  const [themes, counts] = await Promise.all([repo.listThemes(), repo.themeCounts()]);
  const countOf = new Map(counts.map((c) => [c.themeId, c]));
  const weight = (id: string) => {
    const c = countOf.get(id) ?? NONE;
    return c.notes + c.lessons + c.captured + c.folders;
  };

  // Default slots follow creation order, so adding to a theme never moves a planet.
  const byAge = [...themes].sort((a, b) => a.colorIndex - b.colorIndex || a.createdAt.localeCompare(b.createdAt));
  const planets: MapPlanet[] = byAge.map((t, i) => {
    const pos = t.position ?? defaultPosition(i);
    return {
      id: t.id,
      name: t.name,
      hue: themeColor(t.colorIndex),
      r: radiusFor(weight(t.id)),
      x: pos.x,
      y: pos.y,
      description: describe(countOf.get(t.id) ?? NONE),
    };
  });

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
              <circle cx="100" cy="100" r="16" fill="#1d5f8f" />
            </svg>
            <h2 id="first-theme" className={styles.question}>
              What is the first theme you want to map?
            </h2>
            <NewThemeForm autoFocus />
          </section>
        ) : (
          <>
            <section className={styles.system} aria-label="Your themes as planets">
              <SolarMap planets={planets} />
              <p className={styles.hint}>Drag a planet to move it. Tap or click it to open.</p>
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
                        <span className={styles.themeCount}>{describe(countOf.get(t.id) ?? NONE)}</span>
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
