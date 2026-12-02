import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { DocEditor } from "@/components/DocEditor";
import { getRepository } from "@/lib/data";
import { clockTime, shortDate, themeColor } from "@/lib/domain/format";
import { dayKeyFor } from "@/lib/domain/day";
import styles from "./doc.module.css";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ docId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { docId } = await params;
  const doc = await getRepository().getDoc(docId);
  return { title: doc?.title ?? "File" };
}

export default async function DocPage({ params }: Params) {
  const { docId } = await params;
  const repo = getRepository();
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

  return (
    <>
      <TopBar current="map" />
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
        <DocEditor
          key={doc.id}
          doc={doc}
          lastSaved={`${shortDate(dayKeyFor(updated))}, ${clockTime(doc.updatedAt)}`}
        />
      </main>
    </>
  );
}
