import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { isOwner } from "@/lib/auth/owner";
import { wordCount } from "@/lib/domain/words";
import { safeDocHtml } from "@/lib/domain/sanitize";
import { DocEditor } from "@/components/DocEditor";
import { getRepository } from "@/lib/data/space";
import { Connections } from "@/components/map/Connections";
import { allPlaces, loadLibrary } from "@/lib/library/everything";
import { MoveDocForm, type Choice } from "@/components/map/PlaceForms";
import { clockTime, shortDate, themeColor } from "@/lib/domain/format";
import { dayKeyFor, todayKey } from "@/lib/domain/day";
import { JOURNAL_FOLDER, journalDayOf } from "@/lib/journal/journal";
import styles from "./doc.module.css";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ docId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { docId } = await params;
  const doc = await (await getRepository()).getDoc(docId);
  return { title: doc?.title ?? "File" };
}

const VEIL_WORDS = ["quiet", "words", "kept", "for", "now", "a", "thought", "still", "growing", "here", "in", "the", "dark"];

/** Neutral stand-in text about as long as the real writing (capped), so the blur has a shape. */
function veil(words: number): string {
  const n = Math.min(Math.max(words, 12), 220);
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(VEIL_WORDS[(i * 7 + 3) % VEIL_WORDS.length]);
  return out.join(" ");
}

export default async function DocPage({ params }: Params) {
  const { docId } = await params;
  const repo = (await getRepository());
  const owner = await isOwner();
  const doc = await repo.getDoc(docId);
  if (!doc) notFound();
  const [theme, folders] = await Promise.all([repo.getTheme(doc.themeId), repo.listFolders(doc.themeId)]);
  if (!theme) notFound();

  const byId = new Map(folders.map((f) => [f.id, f]));
  const path = [];
  let cur = doc.folderId ? byId.get(doc.folderId) : undefined;
  while (cur && path.length < 50) {
    path.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  const updated = new Date(doc.updatedAt);
  const lastSaved = `${shortDate(dayKeyFor(updated))}, ${clockTime(doc.updatedAt)}`;

  // A journal page reads as a day, not a file: no file tools, and it belongs to Days.
  const inJournal =
    theme.isSelf && path.length === 1 && path[0].name.toLowerCase() === JOURNAL_FOLDER.toLowerCase();
  const journalDay = inJournal ? journalDayOf(doc.title) : null;
  if (owner && journalDay) {
    if (journalDay === todayKey()) redirect("/#journal");
    return (
      <>
        <TopBar current="days" />
        <main className={styles.main}>
          <nav aria-label="Where this page lives" className={styles.trail}>
            <ol>
              <li>
                <Link href={`/days?month=${journalDay.slice(0, 7)}`}>Days</Link>
              </li>
              <li aria-current="page">Journal</li>
            </ol>
          </nav>
          <DocEditor key={doc.id} doc={doc} lastSaved={lastSaved} journal={{ day: journalDay, showTitle: true }} />
        </main>
      </>
    );
  }

  // Where the file can move: the top of any theme, or any folder except where it is now.
  const lib = await loadLibrary(repo);
  const moveChoices: Choice[] = owner
    ? allPlaces(lib).flatMap((p) => {
        if (p.ref.kind === "doc") return [];
        const here = p.ref.kind === "theme" ? !doc.folderId && p.ref.id === doc.themeId : p.ref.id === doc.folderId;
        if (here) return [];
        const path = [...p.where.split(" / ").slice(1), p.name].join(" / ");
        return [{ value: p.key, label: p.ref.kind === "theme" ? `${p.name} (top level)` : `Inside ${path}`, group: p.themeName }];
      })
    : [];

  return (
    <>
      <TopBar current="map" visitor={!owner} />
      <main className={styles.main} style={{ "--hue": themeColor(theme.colorIndex) } as React.CSSProperties}>
        <nav aria-label="Where this file lives" className={styles.trail}>
          <ol>
            <li>
              <Link href="/map">Map</Link>
            </li>
            <li>
              <Link href={`/map/${theme.id}`}>{theme.name}</Link>
            </li>
            {path.map((f) => (
              <li key={f.id}>
                <Link href={`/map/${theme.id}?folder=${f.id}`}>{f.name}</Link>
              </li>
            ))}
          </ol>
        </nav>
        {owner ? (
          <DocEditor
            key={doc.id}
            doc={doc}
            lastSaved={lastSaved}
          />
        ) : (
          <article className={styles.read} aria-labelledby="doc-title">
            <p className={styles.readMeta}>
              {doc.kind === "lesson" ? "Lesson" : "File"} · {shortDate(dayKeyFor(updated))}
            </p>
            <h1 id="doc-title" className={styles.readTitle}>
              {doc.title}
            </h1>
            {doc.shared ? (
              <div className={`${styles.readBody} prose`} dangerouslySetInnerHTML={{ __html: safeDocHtml(doc.body) }} />
            ) : (
              <>
                <p className={styles.privateNote}>The writing in this file is kept private.</p>
                {/* Stand-in text only: the real words are never sent to a visitor. */}
                <div className={`${styles.readBody} ${styles.veiled}`} aria-hidden="true">
                  {veil(wordCount(doc.body))}
                </div>
              </>
            )}
          </article>
        )}
        {owner && (
          <div className={styles.connections}>
            <MoveDocForm key={`${doc.themeId}-${doc.folderId}`} id={doc.id} title={doc.title} choices={moveChoices} />
          </div>
        )}
        <div className={styles.connections}>
          <Connections here={{ kind: "doc", id: doc.id }} lib={lib} owner={owner} />
        </div>
      </main>
    </>
  );
}
