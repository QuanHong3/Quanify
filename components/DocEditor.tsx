"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Doc } from "@/lib/domain/types";
import { deleteDoc, saveDoc } from "@/lib/library/actions";
import type { FormState } from "@/lib/today/actions";
import styles from "./DocEditor.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

const AUTOSAVE_MS = 900;

export function DocEditor({ doc, lastSaved }: { doc: Doc; lastSaved: string }) {
  const [state, dispatch, pending] = useActionState(saveDoc, initial);
  const [dirty, setDirty] = useState(false);
  const [kind, setKind] = useState(doc.kind);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  // Which edit the last save captured, so typing during a save stays marked unsaved.
  const edits = useRef(0);
  const savedEdit = useRef(0);
  // The latest unsaved form contents, kept outside the DOM so a save can still run while leaving.
  const latest = useRef<FormData | null>(null);

  // Grow the writing area with its content.
  const fit = () => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  };
  useEffect(fit, []);

  /** Save now. Dispatching directly (not submitting) keeps the form from resetting mid-typing. */
  const saveNow = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const form = formRef.current;
    if (!form || !dirtyRef.current) return;
    savedEdit.current = edits.current;
    const data = new FormData(form);
    startTransition(() => dispatch(data));
  };

  useEffect(() => {
    if (state.ok && savedEdit.current === edits.current) {
      dirtyRef.current = false;
      setDirty(false);
    }
  }, [state.stamp, state.ok]);

  // Autosave: never asks. Save shortly after typing stops, when the tab is hidden, and on leaving.
  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current || !latest.current) return;
      if (timer.current) clearTimeout(timer.current);
      void saveDoc(initial, latest.current);
      dirtyRef.current = false;
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const changed = () => {
    if (formRef.current) latest.current = new FormData(formRef.current);
    edits.current += 1;
    dirtyRef.current = true;
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, AUTOSAVE_MS);
  };

  const status = state.error
    ? state.error
    : pending
      ? "Saving…"
      : dirty
        ? "Editing"
        : state.ok
          ? "Saved"
          : `Last saved ${lastSaved}`;

  return (
    <>
      <form
        ref={formRef}
        className={styles.editor}
        onSubmit={(e) => {
          e.preventDefault();
          saveNow();
        }}
        onChange={changed}
        onKeyDown={(e) => {
          if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            saveNow();
          }
        }}
      >
        <input type="hidden" name="id" value={doc.id} />

        <div className={styles.toolbar}>
          <fieldset className={styles.kind}>
            <legend className="sr-only">This is a</legend>
            {(["note", "lesson"] as const).map((k) => (
              <label key={k} className={styles.kindOption}>
                <input
                  type="radio"
                  name="kind"
                  value={k}
                  checked={kind === k}
                  onChange={() => setKind(k)}
                />
                <span>{k === "note" ? "File" : "Lesson"}</span>
              </label>
            ))}
          </fieldset>
          <label className={styles.share}>
            <input type="checkbox" name="shared" defaultChecked={doc.shared} />
            <span>Show to visitors</span>
          </label>
          <p
            className={`${styles.status} ${state.error ? styles.error : ""}`}
            role="status"
          >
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
          placeholder={
            kind === "lesson"
              ? "Where did this lesson come from? When does it apply?"
              : "Write."
          }
          autoFocus={doc.body.length === 0}
        />
      </form>

      <div className={styles.footer}>
        {confirmDelete ? (
          <form action={deleteDoc} className={styles.confirm}>
            <input type="hidden" name="id" value={doc.id} />
            <span>Delete this {kind === "lesson" ? "lesson" : "file"} for good?</span>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setConfirmDelete(false)}
            >
              Keep it
            </button>
            <button type="submit" className="btn">
              Delete
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => setConfirmDelete(true)}
          >
            Delete {kind === "lesson" ? "lesson" : "file"}
          </button>
        )}
      </div>
    </>
  );
}
