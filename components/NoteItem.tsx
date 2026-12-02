"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { NoteWithContext } from "@/lib/domain/types";
import { annotateNote, type FormState } from "@/lib/today/actions";
import styles from "./NoteItem.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

interface Props {
  note: NoteWithContext;
  /** Pre-formatted on the server so time zones stay consistent. */
  time: string;
  annotationDates: Record<string, string>;
  hue: string;
}

export function NoteItem({ note, time, annotationDates, hue }: Props) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(annotateNote, initial);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state.ok) setOpen(false);
  }, [state.stamp, state.ok]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  return (
    <li className={styles.item} style={{ "--hue": hue } as React.CSSProperties}>
      <div className={styles.meta}>
        <span className={`${styles.field} caps`}>
          <svg aria-hidden="true" viewBox="0 0 10 10" width="9" height="9">
            <rect x="1.5" y="1.5" width="7" height="7" transform="rotate(45 5 5)" fill="var(--hue)" />
          </svg>
          {note.field.name}
        </span>
        <time className={styles.time} dateTime={note.createdAt}>
          {time}
        </time>
      </div>
      <p className={styles.body}>{note.body}</p>

      {note.annotations.length > 0 && (
        <ol className={styles.slips} aria-label="Later thoughts">
          {note.annotations.map((a) => (
            <li key={a.id} className={styles.slip}>
              <span className={styles.slipDate}>{annotationDates[a.id]}</span>
              <p>{a.body}</p>
            </li>
          ))}
        </ol>
      )}

      {open ? (
        <form action={action} className={styles.annotate}>
          <input type="hidden" name="noteId" value={note.id} />
          <label htmlFor={`annotate-${note.id}`} className="sr-only">
            A later thought on this note
          </label>
          <textarea
            id={`annotate-${note.id}`}
            name="body"
            ref={inputRef}
            rows={2}
            maxLength={4000}
            required
            placeholder="What do you see in it now?"
            style={{ minHeight: "4em" }}
          />
          <div className={styles.annotateRow}>
            {state.error && (
              <p className={styles.error} role="alert">
                {state.error}
              </p>
            )}
            <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn" disabled={pending}>
              {pending ? "Adding…" : "Add thought"}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className={`btn btn-quiet ${styles.addLater}`} onClick={() => setOpen(true)}>
          Add a later thought
        </button>
      )}
    </li>
  );
}
