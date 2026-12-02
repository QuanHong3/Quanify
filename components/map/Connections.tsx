import Link from "next/link";
import { disconnect } from "@/lib/library/actions";
import { allPlaces, connectedTo, refKey, type Library, type Place } from "@/lib/library/everything";
import type { NodeRef } from "@/lib/domain/types";
import { ConnectForm, type Choice } from "./PlaceForms";
import styles from "./Connections.module.css";

const KIND: Record<NodeRef["kind"], string> = { theme: "Theme", folder: "Folder", doc: "File" };

/** A picker entry: the theme itself, or "Folder: A / B" and "File: A / Title" inside it. */
export function choiceOf(p: Place): Choice {
  const path = [...p.where.split(" / ").slice(1), p.name].join(" / ");
  return {
    value: p.key,
    label: p.ref.kind === "theme" ? `${p.name} (the whole theme)` : `${KIND[p.ref.kind]}: ${path}`,
    group: p.themeName,
  };
}

/** What this theme, folder or file is connected to, and (for the owner) a way to add more. */
export function Connections({ here, lib, owner }: { here: NodeRef; lib: Library; owner: boolean }) {
  const linked = connectedTo(lib, here);
  if (!owner && linked.length === 0) return null;
  const taken = new Set([refKey(here), ...linked.map((l) => l.place.key)]);
  const choices = allPlaces(lib)
    .filter((p) => !taken.has(p.key))
    .map(choiceOf);
  return (
    <section aria-labelledby={`connections-${here.id}`} className={styles.section}>
      <h2 id={`connections-${here.id}`} className={styles.h2}>
        Connections
      </h2>
      {linked.length > 0 ? (
        <ul className={styles.list}>
          {linked.map(({ connectionId, place }) => (
            <li key={connectionId} className={styles.row}>
              <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" className={styles.mark}>
                <path d="M2 12 Q 8 2 14 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.5 2" />
              </svg>
              <Link href={place.href} className={styles.link}>
                <span className={styles.name}>{place.name}</span>
                <span className={styles.where}>
                  {KIND[place.ref.kind]}
                  {place.where ? ` · ${place.where}` : ""}
                </span>
              </Link>
              {owner && (
                <form action={disconnect}>
                  <input type="hidden" name="id" value={connectionId} />
                  <button type="submit" className="btn btn-quiet" aria-label={`Remove the connection to ${place.name}`}>
                    Remove
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>Not connected to anything yet.</p>
      )}
      {owner && <ConnectForm from={refKey(here)} choices={choices} />}
    </section>
  );
}
