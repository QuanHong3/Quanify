import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { isOwner } from "@/lib/auth/owner";
import { NoteItem } from "@/components/NoteItem";
import { EditPlaceForm } from "@/components/map/EditPlaceForm";
import { PlanetLookForm } from "@/components/map/PlanetLookForm";
import { ThemeSystem } from "@/components/map/ThemeSystem";
import {
  DeleteFolderForm,
  NewDocForm,
  NewFolderForm,
} from "@/components/map/LibraryForms";
import { getRepository } from "@/lib/data/space";
import { clockTime, shortDate, themeColor } from "@/lib/domain/format";
import { dayKeyFor } from "@/lib/domain/day";
import type { Folder, NodeRef } from "@/lib/domain/types";
import { Connections } from "@/components/map/Connections";
import { MoveFolderForm, type Choice } from "@/components/map/PlaceForms";
import { allPlaces, loadLibrary, placeOf } from "@/lib/library/everything";
import { subtreeIds, viewPoint, type ViewPoint } from "@/lib/library/tree";
import { LinesToggle } from "@/components/map/LinesToggle";
import type { Portal } from "@/components/map/ThemeSystem";
import styles from "./theme.module.css";

export const dynamic = "force-dynamic";

type Params = {
  params: Promise<{ themeId: string }>;
  searchParams: Promise<{ folder?: string }>;
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { themeId } = await params;
  const theme = await (await getRepository()).getTheme(themeId);
  return { title: theme?.name ?? "Theme" };
}

function trail(folders: Folder[], id: string | null): Folder[] {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path: Folder[] = [];
  let cur = id ? byId.get(id) : undefined;
  while (cur && path.length < 50) {
    path.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return path;
}

export default async function ThemePage({ params, searchParams }: Params) {
  const { themeId } = await params;
  const { folder: folderParam } = await searchParams;
  const repo = (await getRepository());
  const owner = await isOwner();
  const theme = await repo.getTheme(themeId);
  if (!theme) notFound();

  const [folders, docs] = await Promise.all([
    repo.listFolders(themeId),
    repo.listDocs(themeId),
  ]);
  const current = folderParam
    ? (folders.find((f) => f.id === folderParam) ?? null)
    : null;
  if (folderParam && !current) notFound();
  const folderId = current?.id ?? null;
  // Notes captured on Today stay private: they are only loaded for the owner.
  const captured = folderId || !owner ? [] : await repo.listThemeNotes(themeId);

  const childFolders = folders.filter((f) => f.parentId === folderId);
  const childDocs = docs.filter((d) => d.folderId === folderId);
  const lessons = childDocs.filter((d) => d.kind === "lesson");
  const files = childDocs.filter((d) => d.kind === "note");
  const hue = themeColor(theme.colorIndex);
  const path = trail(folders, folderId);
  const isEmpty =
    childFolders.length === 0 &&
    childDocs.length === 0 &&
    captured.length === 0;
  const placeName = current?.name ?? theme.name;
  const placeDescription = current ? current.description : theme.description;
  const imageUrl = theme.look.imageStamp
    ? `/planet/${theme.id}?v=${encodeURIComponent(theme.look.imageStamp)}`
    : null;

  // Connections, drawn between whatever shows them in this view.
  const lib = await loadLibrary(repo);
  const view = { themeId, folderId };
  const keyOf = (v: ViewPoint) => (v.kind === "center" ? "center" : `${v.kind}:${v.id}`);
  const seen = new Set<string>();
  const links: { a: ViewPoint; b: ViewPoint }[] = [];
  const inner = new Map<string, ViewPoint>();
  const portals: Portal[] = [];
  for (const c of lib.connections) {
    const a = viewPoint(c.a, view, lib.folders, lib.docs);
    const b = viewPoint(c.b, view, lib.folders, lib.docs);
    if (a && b) {
      const ka = keyOf(a);
      const kb = keyOf(b);
      // Both ends inside the same child folder: mark that folder instead of drawing a line.
      if (ka === kb) {
        if (a.kind !== "center") inner.set(ka, a);
        continue;
      }
      const pair = [ka, kb].sort().join("|");
      if (seen.has(pair)) continue;
      seen.add(pair);
      links.push({ a, b });
    } else if (a || b) {
      // One end is outside this view: draw it to a far marker that opens the other end.
      const from = (a ?? b)!;
      const other = placeOf(lib, a ? c.b : c.a);
      if (!other) continue;
      const pair = `${keyOf(from)}|${other.key}`;
      if (seen.has(pair)) continue;
      seen.add(pair);
      portals.push({ from, name: other.name, where: other.where || "Theme", href: other.href });
    }
  }
  const here: NodeRef = current ? { kind: "folder", id: current.id } : { kind: "theme", id: themeId };

  // Where this folder can move: the top of any theme, or into any folder outside itself.
  const moveChoices: Choice[] = [];
  if (owner && current) {
    const inside = subtreeIds(lib.folders, current.id);
    for (const p of allPlaces(lib)) {
      if (p.ref.kind === "doc" || inside.has(p.ref.id)) continue;
      const alreadyHere = p.ref.kind === "theme" ? !current.parentId && p.ref.id === themeId : p.ref.id === current.parentId;
      if (alreadyHere) continue;
      const path = [...p.where.split(" / ").slice(1), p.name].join(" / ");
      moveChoices.push({
        value: p.key,
        label: p.ref.kind === "theme" ? `${p.name} (top level)` : `Inside ${path}`,
        group: p.themeName,
      });
    }
  }

  return (
    <>
      <TopBar current="map" visitor={!owner} />
      <main
        className={styles.main}
        style={{ "--hue": hue } as React.CSSProperties}
      >
        <div className={styles.wash} aria-hidden="true" />
        <nav aria-label="Where you are" className={styles.trail}>
          <ol>
            <li>
              <Link href="/map">Map</Link>
            </li>
            <li>
              {current ? (
                <Link href={`/map/${themeId}`}>{theme.name}</Link>
              ) : (
                <span aria-current="page">{theme.name}</span>
              )}
            </li>
            {path.map((f) => (
              <li key={f.id}>
                {f.id === folderId ? (
                  <span aria-current="page">{f.name}</span>
                ) : (
                  <Link href={`/map/${themeId}?folder=${f.id}`}>{f.name}</Link>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <h1 className={styles.title}>{placeName}</h1>
        {placeDescription && <p className={styles.blurb}>{placeDescription}</p>}
        {owner && (
          <details className={`${styles.captured} ${styles.edit}`} key={folderId ?? "root"}>
            <summary>
              <h2 className={styles.h2}>
                {current || !theme.isSelf ? "Edit name and description" : "Edit description"}
              </h2>
              <svg
                aria-hidden="true"
                viewBox="0 0 12 12"
                width="12"
                height="12"
                className={styles.chevron}
              >
                <path
                  d="M3 4.5 L6 7.5 L9 4.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              </svg>
            </summary>
            <EditPlaceForm
              kind={current ? "folder" : "theme"}
              id={current?.id ?? theme.id}
              name={placeName}
              description={placeDescription}
              nameLocked={!current && theme.isSelf}
            />
          </details>
        )}

        <div className={styles.layout}>
          <section className={styles.chart} aria-label={`${placeName}, opened`}>
            <ThemeSystem
              key={folderId ?? "root"}
              themeId={themeId}
              centerLabel={placeName}
              centerKind={current ? "folder" : theme.isSelf ? "self" : "theme"}
              hue={hue}
              folders={childFolders}
              docs={childDocs}
              capturedCount={captured.length}
              surface={theme.look.surface}
              image={imageUrl}
              links={links}
              inner={[...inner.values()]}
              portals={portals}
            />
            {(links.length > 0 || inner.size > 0 || portals.length > 0) && (
              <p className={styles.linesSwitch}>
                <LinesToggle />
              </p>
            )}
            {owner && !current && !theme.isSelf && (
              <details className={styles.captured}>
                <summary>
                  <h2 className={styles.h2}>Change this planet&rsquo;s look</h2>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 12 12"
                    width="12"
                    height="12"
                    className={styles.chevron}
                  >
                    <path
                      d="M3 4.5 L6 7.5 L9 4.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                  </svg>
                </summary>
                <PlanetLookForm
                  themeId={themeId}
                  hue={hue}
                  surface={theme.look.surface}
                  imageUrl={imageUrl}
                />
              </details>
            )}
          </section>

          <div className={styles.side}>
            {owner && (
              <section className={styles.create} aria-label="Add to this place">
                <NewDocForm
                  themeId={themeId}
                  folderId={folderId}
                  autoFocus={isEmpty}
                  prompt={
                    isEmpty
                      ? theme.isSelf && !current
                        ? "What do you already know about yourself?"
                        : `What do you already know about ${placeName}?`
                      : "What do you want to write down?"
                  }
                />
                <div className={styles.folderForm}>
                  <h2 className={styles.h2}>New folder</h2>
                  <NewFolderForm themeId={themeId} folderId={folderId} />
                </div>
              </section>
            )}

            {!owner && isEmpty && <p className={styles.rowMeta}>Nothing here yet.</p>}

            {childFolders.length > 0 && (
              <section aria-labelledby="folders-h">
                <h2 id="folders-h" className={styles.h2}>
                  Folders
                </h2>
                <ul className={styles.list}>
                  {childFolders.map((f) => {
                    const inside =
                      folders.filter((x) => x.parentId === f.id).length +
                      docs.filter((d) => d.folderId === f.id).length;
                    return (
                      <li key={f.id}>
                        <Link
                          href={`/map/${themeId}?folder=${f.id}`}
                          className={styles.row}
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            width="14"
                            height="14"
                          >
                            <circle
                              cx="8"
                              cy="8"
                              r="6.5"
                              fill="none"
                              stroke="var(--hue)"
                              strokeDasharray="2 2"
                            />
                            <circle cx="8" cy="8" r="3.5" fill="var(--hue)" />
                          </svg>
                          <span className={styles.rowTitle}>
                            {f.name}
                            {f.description && (
                              <span className={styles.rowBlurb}>{f.description}</span>
                            )}
                          </span>
                          <span className={styles.rowMeta}>
                            {inside === 0 ? "Empty" : `${inside} inside`}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {lessons.length > 0 && (
              <section aria-labelledby="lessons-h">
                <h2 id="lessons-h" className={styles.h2}>
                  Lessons
                </h2>
                <ul className={styles.list}>
                  {lessons.map((d) => (
                    <li key={d.id}>
                      <Link href={`/doc/${d.id}`} className={styles.row}>
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          width="14"
                          height="14"
                        >
                          <path
                            d="M8 1 L10 6 L15 8 L10 10 L8 15 L6 10 L1 8 L6 6 Z"
                            fill="var(--hue)"
                            stroke="var(--ink)"
                            strokeWidth="0.75"
                          />
                        </svg>
                        <span className={styles.rowTitle}>{d.title}</span>
                        <span className={styles.rowMeta}>
                          {shortDate(dayKeyFor(new Date(d.updatedAt)))}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {files.length > 0 && (
              <section aria-labelledby="files-h">
                <h2 id="files-h" className={styles.h2}>
                  Files
                </h2>
                <ul className={styles.list}>
                  {files.map((d) => (
                    <li key={d.id}>
                      <Link href={`/doc/${d.id}`} className={styles.row}>
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          width="14"
                          height="14"
                        >
                          <rect
                            x="4"
                            y="4"
                            width="8"
                            height="8"
                            transform="rotate(45 8 8)"
                            fill="var(--hue)"
                          />
                        </svg>
                        <span className={styles.rowTitle}>{d.title}</span>
                        <span className={styles.rowMeta}>
                          {shortDate(dayKeyFor(new Date(d.updatedAt)))}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {captured.length > 0 && (
              <section aria-labelledby="captured-h">
                <details className={styles.captured}>
                  <summary>
                    <h2 id="captured-h" className={styles.h2}>
                      Captured on Today ({captured.length})
                    </h2>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 12 12"
                      width="12"
                      height="12"
                      className={styles.chevron}
                    >
                      <path
                        d="M3 4.5 L6 7.5 L9 4.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.2"
                      />
                    </svg>
                  </summary>
                  <ul className={styles.notes}>
                    {captured.map((n) => (
                      <NoteItem
                        key={n.id}
                        note={n}
                        time={`${shortDate(n.day)}, ${clockTime(n.createdAt)}`}
                        hue={hue}
                        annotationDates={Object.fromEntries(
                          n.annotations.map((a) => [a.id, shortDate(a.day)]),
                        )}
                      />
                    ))}
                  </ul>
                </details>
              </section>
            )}

            <Connections here={here} lib={lib} owner={owner} />

            {owner && current && (
              <details className={`${styles.captured} ${styles.danger}`}>
                <summary>
                  <h2 className={styles.h2}>Move this folder</h2>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 12 12"
                    width="12"
                    height="12"
                    className={styles.chevron}
                  >
                    <path
                      d="M3 4.5 L6 7.5 L9 4.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                  </svg>
                </summary>
                <MoveFolderForm key={current.id} id={current.id} name={current.name} choices={moveChoices} />
              </details>
            )}

            {owner && current && (
              <div className={styles.danger}>
                <DeleteFolderForm
                  id={current.id}
                  themeId={themeId}
                  parentId={current.parentId}
                />
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
