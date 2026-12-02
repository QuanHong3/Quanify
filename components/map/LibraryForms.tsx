"use client";

import { useActionState, useState } from "react";
import { createDoc, createFolder, deleteFolder } from "@/lib/library/actions";
import type { FormState } from "@/lib/today/actions";
import styles from "../forms.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

interface Place {
  themeId: string;
  folderId: string | null;
}

export function NewDocForm({ themeId, folderId, prompt, autoFocus = false }: Place & { prompt: string; autoFocus?: boolean }) {
  const [state, action, pending] = useActionState(createDoc, initial);
  const [kind, setKind] = useState<"note" | "lesson">("note");
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="themeId" value={themeId} />
      {folderId && <input type="hidden" name="folderId" value={folderId} />}
      <label htmlFor="doc-title" className={styles.question}>
        {prompt}
      </label>
      <fieldset className={styles.fields}>
        <legend className="sr-only">Kind</legend>
        <label className={styles.chip}>
          <input type="radio" name="kind" value="note" checked={kind === "note"} onChange={() => setKind("note")} />
          <span>File</span>
        </label>
        <label className={styles.chip}>
          <input type="radio" name="kind" value="lesson" checked={kind === "lesson"} onChange={() => setKind("lesson")} />
          <span>Lesson</span>
        </label>
      </fieldset>
      <div className={styles.inline}>
        <input
          id="doc-title"
          name="title"
          type="text"
          required
          maxLength={160}
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder={kind === "lesson" ? "The lesson, in a line" : "A title"}
          aria-describedby={state.error ? "doc-error" : undefined}
        />
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Opening…" : kind === "lesson" ? "Write lesson" : "Write file"}
        </button>
        {state.error && (
          <p id="doc-error" className={`${styles.status} ${styles.error}`} role="alert">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}

export function NewFolderForm({ themeId, folderId }: Place) {
  const [state, action, pending] = useActionState(createFolder, initial);
  return (
    <form action={action} className={styles.inline}>
      <input type="hidden" name="themeId" value={themeId} />
      {folderId && <input type="hidden" name="parentId" value={folderId} />}
      <label htmlFor="folder-name" className="sr-only">
        Folder name
      </label>
      <input
        id="folder-name"
        name="name"
        type="text"
        required
        maxLength={80}
        autoComplete="off"
        placeholder="Folder name"
        aria-describedby={state.error ? "folder-error" : undefined}
      />
      <button type="submit" className="btn" disabled={pending}>
        {pending ? "Creating…" : "Create folder"}
      </button>
      {state.error && (
        <p id="folder-error" className={`${styles.status} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function DeleteFolderForm({ id, themeId, parentId }: { id: string; themeId: string; parentId: string | null }) {
  const [state, action, pending] = useActionState(deleteFolder, initial);
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" className="btn btn-quiet" onClick={() => setConfirming(true)}>
        Delete folder
      </button>
    );
  }
  return (
    <form action={action} className={styles.row} style={{ justifyContent: "flex-start" }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="themeId" value={themeId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <span className={styles.hint}>Only an empty folder can be deleted.</span>
      <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>
        Keep it
      </button>
      <button type="submit" className="btn" disabled={pending}>
        {pending ? "Deleting…" : "Delete"}
      </button>
      {state.error && (
        <p className={`${styles.status} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
