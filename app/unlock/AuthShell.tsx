import styles from "./unlock.module.css";

/** The small ringed planet and wordmark that frame every sign-in page. */
export function AuthShell({ title, lead, children }: { title?: string; lead?: string; children: React.ReactNode }) {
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
      <h1 className={`${styles.title} caps`}>{title ?? "Quanify"}</h1>
      {lead && <p className={styles.lead}>{lead}</p>}
      {children}
    </main>
  );
}
