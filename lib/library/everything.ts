import "server-only";
import type { Repository } from "@/lib/data/repository";
import type { Connection, Doc, Folder, NodeRef, Theme } from "@/lib/domain/types";
import { folderChain, locate } from "./tree";

/** Everything in the Library at once: for pickers and for drawing connections. */
export interface Library {
  themes: Theme[];
  folders: Folder[];
  docs: Doc[];
  connections: Connection[];
}

export async function loadLibrary(repo: Repository): Promise<Library> {
  const [self, connections] = await Promise.all([repo.selfTheme(), repo.listConnections()]);
  const listed = await repo.listThemes();
  const themes = [self, ...listed.filter((t) => t.id !== self.id)];
  const perTheme = await Promise.all(themes.map((t) => Promise.all([repo.listFolders(t.id), repo.listDocs(t.id)])));
  return {
    themes,
    folders: perTheme.flatMap(([f]) => f),
    docs: perTheme.flatMap(([, d]) => d),
    connections,
  };
}

export const refKey = (r: NodeRef) => `${r.kind}:${r.id}`;

export function parseRef(value: unknown): NodeRef | null {
  if (typeof value !== "string") return null;
  const m = /^(theme|folder|doc):([\w-]{1,64})$/.exec(value);
  return m ? { kind: m[1] as NodeRef["kind"], id: m[2] } : null;
}

/** One thing in the Library, ready to show in a list. */
export interface Place {
  ref: NodeRef;
  key: string;
  /** Its own name. */
  name: string;
  /** Where it lives, e.g. "Karma / Concept". Empty for a theme. */
  where: string;
  themeId: string;
  themeName: string;
  href: string;
}

export function placeOf(lib: Library, ref: NodeRef): Place | null {
  const at = locate(ref, lib.folders, lib.docs);
  if (!at) return null;
  const theme = lib.themes.find((t) => t.id === at.themeId);
  if (!theme) return null;
  const names = (ids: string[]) => ids.map((id) => lib.folders.find((f) => f.id === id)?.name ?? "");
  const base = { ref, key: refKey(ref), themeId: theme.id, themeName: theme.name };
  if (ref.kind === "theme") return { ...base, name: theme.name, where: "", href: `/map/${theme.id}` };
  if (ref.kind === "folder") {
    const above = names(at.chain.slice(0, -1));
    return {
      ...base,
      name: names(at.chain.slice(-1))[0],
      where: [theme.name, ...above].join(" / "),
      href: `/map/${theme.id}?folder=${ref.id}`,
    };
  }
  const doc = lib.docs.find((d) => d.id === ref.id)!;
  return { ...base, name: doc.title, where: [theme.name, ...names(at.chain)].join(" / "), href: `/doc/${doc.id}` };
}

/** Every theme, folder and file, grouped by theme, in reading order. */
export function allPlaces(lib: Library): Place[] {
  const out: Place[] = [];
  for (const t of lib.themes) {
    const push = (ref: NodeRef) => {
      const p = placeOf(lib, ref);
      if (p) out.push(p);
    };
    push({ kind: "theme", id: t.id });
    const folders = lib.folders.filter((f) => f.themeId === t.id);
    const label = (f: Folder) => folderChain(folders, f.id).map((id) => folders.find((x) => x.id === id)?.name ?? "").join(" / ");
    for (const f of [...folders].sort((x, y) => label(x).localeCompare(label(y)))) push({ kind: "folder", id: f.id });
    for (const d of lib.docs.filter((x) => x.themeId === t.id)) push({ kind: "doc", id: d.id });
  }
  return out;
}

/** The things connected to `ref`, with the connection id to remove each one. */
export function connectedTo(lib: Library, ref: NodeRef): { connectionId: string; place: Place }[] {
  const out: { connectionId: string; place: Place }[] = [];
  for (const c of lib.connections) {
    const other = c.a.kind === ref.kind && c.a.id === ref.id ? c.b : c.b.kind === ref.kind && c.b.id === ref.id ? c.a : null;
    const place = other && placeOf(lib, other);
    if (place) out.push({ connectionId: c.id, place });
  }
  return out;
}
