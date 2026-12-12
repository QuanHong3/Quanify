import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { isOwner } from "@/lib/auth/owner";
import { SELF_NAME } from "@/lib/domain/self";
import { NewThemeForm } from "@/components/map/NewThemeForm";
import { NameCentreForm } from "../unlock/AuthForms";
import { SolarMap, type MapPlanet } from "@/components/map/SolarMap";
import { getRepository } from "@/lib/data/space";
import { loadLibrary } from "@/lib/library/everything";
import { locate } from "@/lib/library/tree";
import { LinesToggle } from "@/components/map/LinesToggle";
import { themeColor } from "@/lib/domain/format";
import { defaultOffset, investment, relativeRadii } from "@/lib/map/layout";
import styles from "./map.module.css";

export const metadata: Metadata = { title: "Map" };
export const dynamic = "force-dynamic";

function describe(c: {
  folders: number;
  notes: number;
  lessons: number;
  captured: number;
}): string {
  const parts = [
    [c.notes, "file", "files"],
    [c.lessons, "lesson", "lessons"],
    [c.folders, "folder", "folders"],
    [c.captured, "captured note", "captured notes"],
  ] as const;
  const text = parts
    .filter(([n]) => n > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  return text.length ? text.join(", ") : "Empty";
}

const NONE = { folders: 0, notes: 0, lessons: 0, captured: 0, words: 0 };

export default async function MapPage({ searchParams }: { searchParams: Promise<{ arrived?: string; named?: string }> }) {
  const { arrived, named } = await searchParams;
  const repo = (await getRepository());
  const owner = await isOwner();
  const found = await repo.findSelfTheme();
  // A new account names its centre planet first, right here on its own map.
  const unnamed = owner && !found;
  const self = found ?? { id: "self", name: unnamed ? "" : SELF_NAME, colorIndex: -1, description: null };
  const [all, counts] = await Promise.all([
    repo.listThemes(),
    repo.themeCounts(),
  ]);
  const themes = all.filter((t) => !t.isSelf);
  const countOf = new Map(counts.map((c) => [c.themeId, c]));

  // Connections between things in different themes become lines between their planets.
  const lib = await loadLibrary(repo);
  const seen = new Set<string>();
  const innerThemes = new Set<string>();
  const links = lib.connections.flatMap((c) => {
    const a = locate(c.a, lib.folders, lib.docs)?.themeId;
    const b = locate(c.b, lib.folders, lib.docs)?.themeId;
    if (!a || !b) return [];
    // Both ends in one theme: a ring on that planet instead of a line.
    if (a === b) {
      innerThemes.add(a);
      return [];
    }
    const pair = [a, b].sort().join("|");
    if (seen.has(pair)) return [];
    seen.add(pair);
    return [{ a, b }];
  });

  // Default slots follow creation order, so adding to a theme never moves a planet.
  const byAge = [...themes].sort(
    (a, b) =>
      a.colorIndex - b.colorIndex || a.createdAt.localeCompare(b.createdAt),
  );
  // Size shows where the owner has invested most: words written plus every note, file and lesson.
  const radii = relativeRadii(
    byAge.map((t) => investment(countOf.get(t.id) ?? NONE)),
  );
  const planets: MapPlanet[] = byAge.map((t, i) => {
    const pos = t.position ?? defaultOffset(i);
    return {
      id: t.id,
      name: t.name,
      hue: themeColor(t.colorIndex),
      r: radii[i],
      x: pos.x,
      y: pos.y,
      description: describe(countOf.get(t.id) ?? NONE),
      blurb: t.description,
      surface: t.look.surface,
      image: t.look.imageStamp
        ? `/planet/${t.id}?v=${encodeURIComponent(t.look.imageStamp)}`
        : null,
    };
  });

  return (
    <>
      <TopBar current="map" visitor={!owner} />
      <main className={styles.main}>
        <h1 className="sr-only">Map of your themes</h1>

        <>
          <section
            className={styles.system}
            aria-label="Your themes as planets"
          >
            <SolarMap
              readOnly={!owner}
              planets={planets}
              links={links}
              innerThemes={[...innerThemes]}
              arrivedId={owner ? arrived : undefined}
              unnamed={unnamed}
              namedNow={owner && named === "1"}
              self={{
                id: self.id,
                name: self.name,
                description: describe(countOf.get(self.id) ?? NONE),
              }}
            />
            <p className={styles.hint}>
              {unnamed
                ? ""
                : !owner
                ? "Tap or click a planet to open it."
                : arrived && themes.some((t) => t.id === arrived)
                  ? `${themes.find((t) => t.id === arrived)!.name} is in orbit. Tap it to start writing there.`
                  : themes.length === 0
                    ? "Tap your centre to write about yourself."
                    : "Drag a planet to move it. Tap or click it to open."}
            </p>
            {lib.connections.length > 0 && (
              <p className={styles.hint}>
                <LinesToggle />
              </p>
            )}
          </section>

          {unnamed ? (
            <div className={styles.under}>
              <section className={styles.newTheme}>
                <p className={styles.lead}>At the centre of your map sits one planet: you. Everything you learn will orbit it.</p>
                <h2 id="page-heading" className={styles.question}>
                  What should the planet at your centre be called?
                </h2>
                <NameCentreForm suggestion="" />
              </section>
            </div>
          ) : (
          <div className={styles.under}>
            {themes.length > 0 && (
            <section aria-labelledby="all-themes">
              <h2 id="all-themes" className={styles.h2}>
                Themes
              </h2>
              <ul className={styles.themeList}>
                {[self, ...themes].map((t) => (
                  <li key={t.id}>
                    <Link href={`/map/${t.id}`} className={styles.themeRow}>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 12 12"
                        width="12"
                        height="12"
                      >
                        <circle
                          cx="6"
                          cy="6"
                          r="5"
                          style={{ fill: themeColor(t.colorIndex) }}
                        />
                      </svg>
                      <span className={styles.themeName}>
                        {t.name}
                        {t.description && (
                          <span className={styles.themeBlurb}>{t.description}</span>
                        )}
                      </span>
                      <span className={styles.themeCount}>
                        {describe(countOf.get(t.id) ?? NONE)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            )}
            {owner && (
              <section aria-labelledby="new-theme" className={styles.newTheme}>
                {themes.length === 0 ? (
                  <h2 id="new-theme" className={styles.question}>
                    What is the first theme you want to map?
                  </h2>
                ) : (
                  <h2 id="new-theme" className={styles.h2}>
                    New theme
                  </h2>
                )}
                <NewThemeForm autoFocus={themes.length === 0} />
              </section>
            )}
          </div>
          )}
        </>
      </main>
    </>
  );
}
