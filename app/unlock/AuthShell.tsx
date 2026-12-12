import { MePlanet } from "@/components/map/Planet";
import styles from "./unlock.module.css";

/**
 * The frame of every sign-in page: a small wordmark, a planet, the page's
 * heading and an optional lead. `centre` shows the blue planet a new account
 * is about to name, instead of the quiet grey one.
 */
export function AuthShell({
  title,
  lead,
  question = false,
  centre = false,
  children,
}: {
  title: string;
  lead?: string;
  /** The heading is the site asking something: set in the Question style. */
  question?: boolean;
  centre?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className={styles.main}>
      <p className={`${styles.wordmark} caps`}>Quanify</p>
      {centre ? (
        <svg className={styles.planet} viewBox="-100 -100 200 200" aria-hidden="true">
          <MePlanet r={56} />
        </svg>
      ) : (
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
      )}
      {question && lead && <p className={styles.lead}>{lead}</p>}
      <h1 id="page-heading" className={question ? styles.question : styles.title}>
        {title}
      </h1>
      {!question && lead && <p className={styles.lead}>{lead}</p>}
      {children}
    </main>
  );
}
