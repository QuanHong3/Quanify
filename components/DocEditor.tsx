"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import type { Doc } from "@/lib/domain/types";
import { asHtml } from "@/lib/domain/richtext";
import { deleteDoc, saveDoc, uploadDocImage } from "@/lib/library/actions";
import { startJournal } from "@/lib/journal/actions";
import type { FormState } from "@/lib/today/actions";
import { matchBlocks, type Block } from "./editor/blocks";
import styles from "./DocEditor.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

const AUTOSAVE_MS = 900;
const PICTURE_SIDE = 1600;
const PICTURE_MAX = 2_700_000;

/** Shrink a picture so files stay light: longest side 1600px, webp (jpeg where webp isn't made). */
async function toPicture(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  let side = PICTURE_SIDE;
  try {
    for (let tries = 0; tries < 4; tries++) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const webp = canvas.toDataURL("image/webp", 0.85);
      const url = webp.startsWith("data:image/webp")
        ? webp
        : canvas.toDataURL("image/jpeg", 0.85);
      if (url.length <= PICTURE_MAX) return url;
      side = Math.round(side * 0.7);
    }
    throw new Error("too big");
  } finally {
    bitmap.close();
  }
}

const imagesIn = (list: DataTransfer | null) =>
  Array.from(list?.files ?? []).filter((f) => f.type.startsWith("image/"));

interface Slash {
  from: number;
  to: number;
  query: string;
  x: number;
  y: number;
}

/** "/" typed at the start of a line or after a space opens the block menu. */
function findSlash(editor: Editor, dismissed: number | null): Slash | null {
  const { selection } = editor.state;
  if (!selection.empty) return null;
  const { $from } = selection;
  if ($from.parent.type.name === "codeBlock") return null;
  const before = $from.parent.textBetween(
    0,
    $from.parentOffset,
    undefined,
    "￼",
  );
  const m = /(?:^|\s)\/([\p{L}\d]{0,20})$/u.exec(before);
  if (!m) return null;
  const from = selection.from - m[1].length - 1;
  if (from === dismissed) return null;
  const at = editor.view.coordsAtPos(from);
  return { from, to: selection.from, query: m[1], x: at.left, y: at.bottom };
}

/** A journal page: no file tools, and (on Today) made only once something is written. */
export interface JournalMode {
  day: string;
  /** Show the date as the page heading (on its own page; Today already has one). */
  showTitle: boolean;
}

export function DocEditor({
  doc,
  lastSaved,
  journal,
}: {
  doc: Doc;
  lastSaved: string;
  journal?: JournalMode;
}) {
  const [state, dispatch, pending] = useActionState(saveDoc, initial);
  const [dirty, setDirty] = useState(false);
  const [kind, setKind] = useState(doc.kind);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [slash, setSlash] = useState<Slash | null>(null);
  const [pick, setPick] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  // Which edit the last save captured, so typing during a save stays marked unsaved.
  const edits = useRef(0);
  const savedEdit = useRef(0);
  // The latest unsaved form contents, kept outside the DOM so a save can still run while leaving.
  const latest = useRef<FormData | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const kindRef = useRef(kind);
  kindRef.current = kind;
  // Today's journal page may not exist yet: it is made on the first save.
  const idRef = useRef(doc.id);
  const starting = useRef<Promise<string | null> | null>(null);
  const ensureId = (): Promise<string | null> => {
    if (idRef.current) return Promise.resolve(idRef.current);
    if (!journal) return Promise.resolve(null);
    starting.current ??= startJournal(journal.day).then((res) => {
      starting.current = null;
      if ("error" in res) {
        setNotice(res.error);
        return null;
      }
      idRef.current = res.id;
      return res.id;
    });
    return starting.current;
  };

  /** The form as it stands, with the writing taken straight from the editor. */
  const formData = (form: HTMLFormElement) => {
    const data = new FormData(form);
    data.set("id", idRef.current);
    const ed = editorRef.current;
    data.set("body", ed ? (ed.isEmpty ? "" : ed.getHTML()) : asHtml(doc.body));
    return data;
  };

  /** Save now. Dispatching directly (not submitting) keeps the form from resetting mid-typing. */
  const saveNow = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const form = formRef.current;
    if (!form || !dirtyRef.current) return;
    savedEdit.current = edits.current;
    if (!idRef.current) {
      void ensureId().then((got) => {
        if (got && formRef.current) {
          const data = formData(formRef.current);
          startTransition(() => dispatch(data));
        }
      });
      return;
    }
    const data = formData(form);
    startTransition(() => dispatch(data));
  };

  const changed = () => {
    if (formRef.current) latest.current = formData(formRef.current);
    edits.current += 1;
    dirtyRef.current = true;
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, AUTOSAVE_MS);
  };

  // The editor is made once; these refs let its handlers reach the latest state.
  const live = useRef({
    changed,
    slash,
    items: [] as Block[],
    pick,
    dismissed: null as number | null,
  });
  const items = slash ? matchBlocks(slash.query) : [];
  live.current.changed = changed;
  live.current.slash = slash;
  live.current.items = items;
  live.current.pick = pick;

  const addPictures = async (files: File[], at?: number) => {
    for (const file of files) {
      setNotice("Adding picture…");
      try {
        const docId = await ensureId();
        if (!docId) continue;
        const res = await uploadDocImage(docId, await toPicture(file));
        if ("error" in res) {
          setNotice(res.error);
          continue;
        }
        const ed = editorRef.current;
        if (!ed) return;
        const node = {
          type: "image",
          attrs: { src: res.src, alt: file.name.replace(/\.[^.]+$/, "") },
        };
        if (at === undefined) ed.chain().focus().insertContent(node).run();
        else ed.chain().focus().insertContentAt(at, node).run();
        setNotice(null);
      } catch {
        setNotice("That picture couldn't be added.");
      }
    }
  };
  const addPicturesRef = useRef(addPictures);
  addPicturesRef.current = addPictures;

  const choose = (block: Block) => {
    const ed = editorRef.current;
    const s = live.current.slash;
    if (!ed || !s) return;
    ed.chain().focus().deleteRange({ from: s.from, to: s.to }).run();
    setSlash(null);
    if (block.id === "picture") fileRef.current?.click();
    else block.run(ed);
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  const editor = useEditor({
    immediatelyRender: false,
    autofocus: !journal && doc.body.length === 0 ? "end" : false,
    content: asHtml(doc.body),
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === "heading"
            ? "Heading"
            : journal
              ? "What’s on your mind? Write as long and as loosely as you like."
              : kindRef.current === "lesson"
                ? "Where did this lesson come from? Type / for headings, lists, pictures…"
                : "Write, or type / for headings, lists, pictures…",
      }),
    ],
    editorProps: {
      attributes: {
        class: `prose ${styles.body}`,
        "aria-label": "Writing",
        spellcheck: "true",
      },
      // Pictures from other sites aren't kept, so leave them out of pasted text.
      transformPastedHTML: (html) => html.replace(/<img\b[^>]*>/gi, ""),
      handlePaste: (_view, event) => {
        const files = imagesIn(event.clipboardData);
        if (!files.length || event.clipboardData?.getData("text/plain"))
          return false;
        event.preventDefault();
        void addPicturesRef.current(files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = imagesIn(event.dataTransfer);
        if (!files.length) return false;
        event.preventDefault();
        const at = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        })?.pos;
        void addPicturesRef.current(files, at);
        return true;
      },
      handleKeyDown: (_view, event) => {
        const { slash: s, items: list, pick: p } = live.current;
        if (!s) return false;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          if (!list.length) return false;
          const step = event.key === "ArrowDown" ? 1 : -1;
          setPick((p + step + list.length) % list.length);
          return true;
        }
        if (event.key === "Enter" || event.key === "Tab") {
          if (!list.length) return false;
          chooseRef.current(list[Math.min(p, list.length - 1)]);
          return true;
        }
        if (event.key === "Escape") {
          live.current.dismissed = s.from;
          setSlash(null);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      live.current.changed();
      const s = findSlash(ed, live.current.dismissed);
      setSlash(s);
      if (s?.query !== live.current.slash?.query) setPick(0);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      if (!live.current.slash) return;
      setSlash(findSlash(ed, live.current.dismissed));
    },
    onBlur: () => setSlash(null),
  });
  editorRef.current = editor;

  useEffect(() => {
    if (state.ok && savedEdit.current === edits.current) {
      dirtyRef.current = false;
      setDirty(false);
    }
  }, [state.stamp, state.ok]);

  // Autosave: never asks. Save shortly after typing stops, when the tab is hidden, and on leaving.
  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current || !latest.current || !latest.current.get("id"))
        return;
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

  // The block menu follows the text; close it rather than leave it behind on scroll.
  useEffect(() => {
    if (!slash) return;
    const close = () => setSlash(null);
    window.addEventListener("scroll", close, { passive: true });
    return () => window.removeEventListener("scroll", close);
  }, [slash]);

  const status = notice
    ? notice
    : state.error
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
        className={`${styles.editor} ${journal ? styles.journalEditor : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          saveNow();
        }}
        onChange={(e) => {
          // The picture picker isn't part of the file's text.
          if ((e.target as EventTarget) !== fileRef.current) changed();
        }}
        onKeyDown={(e) => {
          if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            saveNow();
          }
        }}
      >
        <input type="hidden" name="id" value={doc.id} />

        {journal ? (
          <>
            <input type="hidden" name="kind" value="note" />
            <input type="hidden" name="title" value={doc.title} />
            {journal.showTitle && (
              <h1 id="doc-title" className={styles.journalTitle}>
                {doc.title}
              </h1>
            )}
            <div className={`${styles.toolbar} ${styles.journalBar}`}>
              {editor && (
                <Formatting
                  editor={editor}
                  onPicture={() => fileRef.current?.click()}
                />
              )}
            </div>
          </>
        ) : (
          <>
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
                <input
                  type="checkbox"
                  name="shared"
                  defaultChecked={doc.shared}
                />
                <span>Show to visitors</span>
              </label>
              <p
                className={`${styles.status} ${state.error ? styles.error : ""}`}
                role="status"
              >
                {status}
              </p>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={pending}
              >
                Save
              </button>
              {editor && (
                <Formatting
                  editor={editor}
                  onPicture={() => fileRef.current?.click()}
                />
              )}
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
              onKeyDown={(e) => {
                // Enter in the title moves on to the writing, like a heading in a document.
                if (e.key === "Enter") {
                  e.preventDefault();
                  editor?.commands.focus("start");
                }
              }}
            />
          </>
        )}

        {editor ? (
          <EditorContent editor={editor} className={styles.writing} />
        ) : (
          <div
            className={`prose ${styles.body} ${styles.writing}`}
            // Shown only until the editor starts; same HTML the editor gets.
            dangerouslySetInnerHTML={{ __html: asHtml(doc.body) }}
          />
        )}
        {journal && (
          <p
            className={`${styles.status} ${styles.journalStatus} ${state.error ? styles.error : ""}`}
            role="status"
          >
            {notice ??
              state.error ??
              (pending
                ? "Saving…"
                : dirty
                  ? "Editing"
                  : state.ok
                    ? "Saved"
                    : idRef.current
                      ? `Last saved ${lastSaved}`
                      : "Saves as you write")}
          </p>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void addPictures(files);
          }}
        />
      </form>

      {slash && (
        <div
          className={styles.slash}
          role="listbox"
          aria-label="Turn this line into"
          style={{ left: slash.x, top: slash.y + 6 }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {items.length === 0 ? (
            <p className={styles.slashEmpty}>No block called “{slash.query}”</p>
          ) : (
            items.map((b, i) => (
              <button
                key={b.id}
                type="button"
                role="option"
                aria-selected={i === pick}
                className={styles.slashItem}
                onMouseEnter={() => setPick(i)}
                onClick={() => choose(b)}
              >
                <span>{b.label}</span>
                <span className={styles.slashHint}>{b.hint}</span>
              </button>
            ))
          )}
        </div>
      )}

      {!journal && (
        <div className={styles.footer}>
          {confirmDelete ? (
            <form action={deleteDoc} className={styles.confirm}>
              <input type="hidden" name="id" value={doc.id} />
              <span>
                Delete this {kind === "lesson" ? "lesson" : "file"} for good?
              </span>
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
      )}
    </>
  );
}

/** The formatting row: what Word or Notion would offer, with the usual shortcuts. */
function Formatting({
  editor,
  onPicture,
}: {
  editor: Editor;
  onPicture: () => void;
}) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullets: e.isActive("bulletList"),
      numbers: e.isActive("orderedList"),
      todo: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });

  const setLink = () => {
    const before = editor.getAttributes("link").href as string | undefined;
    const typed = window.prompt(
      "Link to (leave empty to remove the link)",
      before ?? "https://",
    );
    if (typed === null) return;
    const href = typed.trim();
    if (!href) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    const url = /^(https?:|mailto:)/i.test(href) ? href : `https://${href}`;
    if (editor.state.selection.empty && !before) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: href,
          marks: [{ type: "link", attrs: { href: url } }],
        })
        .run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: url })
        .run();
    }
  };

  const tool = (
    label: string,
    title: string,
    active: boolean,
    run: () => void,
    cls?: string,
    disabled?: boolean,
  ) => (
    <button
      type="button"
      className={`${styles.tool} ${cls ?? ""}`}
      aria-label={title}
      title={title}
      aria-pressed={active}
      disabled={disabled}
      // Keep the cursor where it is in the writing.
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      {label}
    </button>
  );
  const c = () => editor.chain().focus();

  return (
    <div className={styles.format} role="toolbar" aria-label="Formatting">
      <span className={styles.group}>
        {tool(
          "B",
          "Bold (Ctrl+B)",
          on.bold,
          () => c().toggleBold().run(),
          styles.bold,
        )}
        {tool(
          "I",
          "Italic (Ctrl+I)",
          on.italic,
          () => c().toggleItalic().run(),
          styles.italic,
        )}
        {tool(
          "U",
          "Underline (Ctrl+U)",
          on.underline,
          () => c().toggleUnderline().run(),
          styles.underline,
        )}
        {tool(
          "S",
          "Strikethrough (Ctrl+Shift+S)",
          on.strike,
          () => c().toggleStrike().run(),
          styles.strike,
        )}
        {tool("</>", "Inline code (Ctrl+E)", on.code, () =>
          c().toggleCode().run(),
        )}
        {tool("Link", "Link", on.link, setLink)}
      </span>
      <span className={styles.group}>
        {tool("H1", "Heading 1 (type # and a space)", on.h1, () =>
          c().toggleHeading({ level: 1 }).run(),
        )}
        {tool("H2", "Heading 2 (type ## and a space)", on.h2, () =>
          c().toggleHeading({ level: 2 }).run(),
        )}
        {tool("H3", "Heading 3 (type ### and a space)", on.h3, () =>
          c().toggleHeading({ level: 3 }).run(),
        )}
      </span>
      <span className={styles.group}>
        {tool("•", "Bulleted list (type - and a space)", on.bullets, () =>
          c().toggleBulletList().run(),
        )}
        {tool("1.", "Numbered list (type 1. and a space)", on.numbers, () =>
          c().toggleOrderedList().run(),
        )}
        {tool("☐", "To-do list (type [ ] and a space)", on.todo, () =>
          c().toggleTaskList().run(),
        )}
        {tool("❝", "Quote (type > and a space)", on.quote, () =>
          c().toggleBlockquote().run(),
        )}
        {tool("{ }", "Code block (type ``` )", on.codeBlock, () =>
          c().toggleCodeBlock().run(),
        )}
        {tool("―", "Divider (type ---)", false, () =>
          c().setHorizontalRule().run(),
        )}
        {tool(
          "Picture",
          "Add a picture (or paste / drop one)",
          false,
          onPicture,
        )}
      </span>
      <span className={styles.group}>
        {tool(
          "↶",
          "Undo (Ctrl+Z)",
          false,
          () => c().undo().run(),
          undefined,
          !on.undo,
        )}
        {tool(
          "↷",
          "Redo (Ctrl+Y)",
          false,
          () => c().redo().run(),
          undefined,
          !on.redo,
        )}
      </span>
    </div>
  );
}
