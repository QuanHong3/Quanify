import Link from "next/link";
import { lock } from "@/lib/auth/actions";
import styles from "./TopBar.module.css";

type Section = "today" | "map";

export function TopBar({ current }: { current?: Section }) {
  const link = (href: string, label: string, section: Section) => (
    <Link
      href={href}
      className={`${styles.tab} caps`}
      aria-current={current === section ? "page" : undefined}
    >
      {label}
    </Link>
  );

  return (
    <header className={styles.bar}>
      <Link href="/" className={`${styles.mark} caps`} aria-label="Quanify, Today">
        <svg aria-hidden="true" viewBox="0 0 12 12" width="10" height="10">
          <rect x="2" y="2" width="8" height="8" transform="rotate(45 6 6)" fill="var(--star)" />
        </svg>
        <span className={styles.word}>Quanify</span>
      </Link>
      <nav className={styles.nav} aria-label="Main">
        {link("/", "Today", "today")}
        {link("/map", "Map", "map")}
      </nav>
      <div className={styles.side}>
        <Link href="/gallery" className="btn btn-quiet">
          Gallery
        </Link>
        <form action={lock}>
          <button type="submit" className="btn btn-quiet">
            Lock
          </button>
        </form>
      </div>
    </header>
  );
}
