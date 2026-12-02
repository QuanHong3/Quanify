"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Doc } from "@/lib/domain/types";
import { deleteDoc, saveDoc } from "@/lib/library/actions";
import type { FormState } from "@/lib/today/actions";
import styles from "./DocEditor.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

export function DocEditor({ doc, lastSaved }: { doc: Doc; lastSaved: string }) {
  const [state, action, pending] = useActionState(saveDoc, initial);
  const [dirty, setDirty] = useState(false);
  const [kind, setKind] = useState(doc.kind);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Grow the writing area with its content.
  const fit = () => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  };
  useEffect(fit, []);

  useEffect(() => {
    if (state.ok) setDirty(false);
  }, [state.stamp, state.ok]);

  // Warn before leaving with unsaved writing.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const status = state.error
    ? state.error
    : pending
      ? "Saving…"
      : dirty
        ? "Unsaved changes"
        : state.ok
          ? "Saved"
          : `Last saved ${lastSaved}`;

  return (
    <>
      <form
        ref={formRef}
        action={action}
        className={styles.editor}
        onChange={() => setDirty(true)}
        onKeyDown={(e) => {
          if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            formRef.current?.requestSubmit();
          }
        }}
      >
        <input type="hidden" name="id" value={doc.id} />

        <div className={styles.toolbar}>
          <fieldset className={styles.kind}>
            <legend className="sr-only">This is a</legend>
            {(["note", "lesson"] as const).map((k) => (
              <label key={k} className={styles.kindOption}>
                <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
                <span>{k === "note" ? "File" : "Lesson"}</span>
              </label>
            ))}
          </fieldset>
          <p className={`${styles.status} ${state.error ? styles.error : ""}`} role="status">
            {status}
          </p>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            Save
          </button>
        </div>

        <label htmlFor="doc-title" className="sr-only">
          Title
        </label>
        <input
          id="doc-title"
          name="title"
          type="text"
          required
          maxLength={160}
          defaultValue={doc.title}
          className={styles.title}
          autoComplete="off"
        />

        <label htmlFor="doc-body" className="sr-only">
          Writing
        </label>
        <textarea
          id="doc-body"
          name="body"
          ref={bodyRef}
          defaultValue={doc.body}
          onInput={fit}
          className={styles.body}
          placeholder={kind === "lesson" ? "Where did this lesson come from? When does it apply?" : "Write."}
          autoFocus={doc.body.length === 0}
        />
      </form>

      <div className={styles.footer}>
        {confirmDelete ? (
          <form action={deleteDoc} className={styles.confirm}>
            <input type="hidden" name="id" value={doc.id} />
            <span>Delete this file for good?</span>
            <button type="button" className="btn btn-quiet" onClick={() => setConfirmDelete(false)}>
              Keep it
            </button>
            <button type="submit" className="btn">
              Delete
            </button>
          </form>
        ) : (
          <button type="button" className="btn btn-quiet" onClick={() => setConfirmDelete(true)}>
            Delete file
          </button>
        )}
      </div>
    </>
  );
}
