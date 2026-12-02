import type { Metadata } from "next";
import Link from "next/link";
import styles from "./gallery.module.css";

export const metadata: Metadata = {
  title: "Gallery",
  description: "What one person chose to share from their own map of knowledge.",
};

export default function GalleryPage() {
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href="/gallery" className={`${styles.mark} caps`}>
          Quanify
        </Link>
      </header>
      <section className={styles.empty} aria-labelledby="gallery-title">
        <h1 id="gallery-title" className={styles.title}>
          Gallery
        </h1>
        <p className={styles.text}>
          Nothing has been shared here yet. Notes stay private until their owner chooses to show one.
        </p>
      </section>
    </main>
  );
}
