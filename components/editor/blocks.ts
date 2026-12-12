import type { Editor } from "@tiptap/react";

/** One kind of block the "/" menu can turn the current line into. */
export interface Block {
  id: string;
  label: string;
  hint: string;
  /** Extra words the menu matches on. */
  keywords: string;
  run: (editor: Editor) => void;
  active?: (editor: Editor) => boolean;
}

export const BLOCKS: Block[] = [
  {
    id: "text",
    label: "Text",
    hint: "Plain writing",
    keywords: "paragraph normal",
    run: (e) => e.chain().focus().setParagraph().run(),
  },
  {
    id: "h1",
    label: "Heading 1",
    hint: "#",
    keywords: "title big h1",
    run: (e) => e.chain().focus().setHeading({ level: 1 }).run(),
    active: (e) => e.isActive("heading", { level: 1 }),
  },
  {
    id: "h2",
    label: "Heading 2",
    hint: "##",
    keywords: "subtitle medium h2",
    run: (e) => e.chain().focus().setHeading({ level: 2 }).run(),
    active: (e) => e.isActive("heading", { level: 2 }),
  },
  {
    id: "h3",
    label: "Heading 3",
    hint: "###",
    keywords: "small h3",
    run: (e) => e.chain().focus().setHeading({ level: 3 }).run(),
    active: (e) => e.isActive("heading", { level: 3 }),
  },
  {
    id: "bullets",
    label: "Bulleted list",
    hint: "-",
    keywords: "ul unordered points",
    run: (e) => e.chain().focus().toggleBulletList().run(),
    active: (e) => e.isActive("bulletList"),
  },
  {
    id: "numbers",
    label: "Numbered list",
    hint: "1.",
    keywords: "ol ordered steps",
    run: (e) => e.chain().focus().toggleOrderedList().run(),
    active: (e) => e.isActive("orderedList"),
  },
  {
    id: "todo",
    label: "To-do list",
    hint: "[ ]",
    keywords: "check checkbox task",
    run: (e) => e.chain().focus().toggleTaskList().run(),
    active: (e) => e.isActive("taskList"),
  },
  {
    id: "quote",
    label: "Quote",
    hint: ">",
    keywords: "blockquote citation",
    run: (e) => e.chain().focus().toggleBlockquote().run(),
    active: (e) => e.isActive("blockquote"),
  },
  {
    id: "code",
    label: "Code",
    hint: "```",
    keywords: "codeblock pre",
    run: (e) => e.chain().focus().toggleCodeBlock().run(),
    active: (e) => e.isActive("codeBlock"),
  },
  {
    id: "divider",
    label: "Divider",
    hint: "---",
    keywords: "line rule hr separator",
    run: (e) => e.chain().focus().setHorizontalRule().run(),
  },
  {
    // The editor opens a file picker for this one.
    id: "picture",
    label: "Picture",
    hint: "Paste or drop works too",
    keywords: "image photo upload",
    run: () => {},
  },
];

/** Blocks whose name or keywords start with what was typed after "/". */
export function matchBlocks(query: string): Block[] {
  const q = query.trim().toLowerCase();
  if (!q) return BLOCKS;
  return BLOCKS.filter((b) =>
    `${b.label} ${b.keywords}`
      .toLowerCase()
      .split(/\s+/)
      .some((w) => w.startsWith(q)),
  );
}
