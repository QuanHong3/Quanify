import type { Metadata } from "next";
import { UnlockForm } from "./UnlockForm";
import styles from "./unlock.module.css";

export const metadata: Metadata = { title: "Unlock", robots: { index: false } };

export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className={styles.main}>
      <svg className={styles.planet} viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <radialGradient id="unlock-body" cx="36%" cy="32%" r="72%">
            <stop offset="0" stopColor="#3b5a60" />
            <stop offset="0.6" stopColor="#15252a" />
            <stop offset="1" stopColor="#070d10" />
          </radialGradient>
        </defs>
        <ellipse cx="100" cy="100" rx="92" ry="30" transform="rotate(-16 100 100)" fill="none" stroke="var(--line-strong)" />
        <circle cx="100" cy="100" r="44" fill="url(#unlock-body)" stroke="rgba(160,196,202,0.4)" />
      </svg>
      <h1 className={`${styles.title} caps`}>Quanify</h1>
      <UnlockForm next={next ?? "/"} />
      <a className={styles.gallery} href="/gallery">
        Visiting? Open the Gallery
      </a>
    </main>
  );
}
