import Link from "next/link";
import { lock } from "@/lib/auth/actions";
import styles from "./TopBar.module.css";

export function TopBar() {
  return (
    <header className={styles.bar}>
      <Link href="/" className={`${styles.mark} caps`}>
        <svg aria-hidden="true" viewBox="0 0 12 12" width="10" height="10">
          <rect x="2" y="2" width="8" height="8" transform="rotate(45 6 6)" fill="var(--star)" />
        </svg>
        Quanify
      </Link>
      <nav className={styles.nav} aria-label="Main">
        <Link href="/gallery" className="btn btn-quiet">
          Gallery
        </Link>
        <form action={lock}>
          <button type="submit" className="btn btn-quiet">
            Lock
          </button>
        </form>
      </nav>
    </header>
  );
}
