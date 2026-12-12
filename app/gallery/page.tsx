import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/space";
import { themeColor } from "@/lib/domain/format";
import { safeDocHtml } from "@/lib/domain/sanitize";
import styles from "./gallery.module.css";

export const metadata: Metadata = {
  title: "Gallery",
  description: "What one person chose to share from their own map of knowledge.",
};
export const dynamic = "force-dynamic";

const dateOf = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

export default async function GalleryPage() {
  const secret = process.env.SESSION_SECRET;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const isOwner = Boolean(secret && (await verifySession(token, secret)));
  const docs = await (await getRepository()).listSharedDocs();

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href={isOwner ? "/" : "/gallery"} className={`${styles.mark} caps`}>
          Quanify
        </Link>
        {isOwner ? (
          <Link href="/" className="btn btn-quiet">
            Back to your space
          </Link>
        ) : (
          <Link href="/map" className="btn btn-quiet">
            See the map
          </Link>
        )}
      </header>

      {isOwner && (
        <p className={styles.ownerNote}>
          This is what visitors see. Turn on &ldquo;Show to visitors&rdquo; in a file to add it here and make its writing readable on the map.
        </p>
      )}

      {docs.length === 0 ? (
        <section className={styles.empty} aria-labelledby="gallery-title">
          <h1 id="gallery-title" className={styles.title}>
            Gallery
          </h1>
          <p className={styles.text}>
            Nothing has been shared here yet. Notes stay private until their owner chooses to show one.
          </p>
        </section>
      ) : (
        <div className={styles.page}>
          <h1 className={styles.title}>Gallery</h1>
          <ol className={styles.pieces}>
            {docs.map((d) => (
              <li key={d.id}>
                <article className={styles.piece} aria-labelledby={`t-${d.id}`}>
                  <p className={styles.meta} style={{ "--hue": themeColor(d.themeColorIndex) } as React.CSSProperties}>
                    <span className={styles.theme}>{d.themeName}</span>
                    <span>{d.kind === "lesson" ? "Lesson" : "Note"}</span>
                    <time dateTime={d.updatedAt}>{dateOf(d.updatedAt)}</time>
                  </p>
                  <h2 id={`t-${d.id}`} className={styles.pieceTitle}>
                    {d.title}
                  </h2>
                  <div className={`${styles.body} prose`} dangerouslySetInnerHTML={{ __html: safeDocHtml(d.body) }} />
                </article>
              </li>
            ))}
          </ol>
        </div>
      )}
    </main>
  );
}
