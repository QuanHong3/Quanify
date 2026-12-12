import type { Doc, Folder, NodeRef } from "@/lib/domain/types";

/** The folder itself and every folder nested inside it, at any depth. */
export function subtreeIds(folders: Pick<Folder, "id" | "parentId">[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of folders) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id);
        grew = true;
      }
    }
  }
  return ids;
}

/** Folder ids from the top of the theme down to (and including) `folderId`. */
export function folderChain(folders: Pick<Folder, "id" | "parentId">[], folderId: string | null): string[] {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain: string[] = [];
  let cur = folderId ? byId.get(folderId) : undefined;
  while (cur && chain.length < 100) {
    chain.unshift(cur.id);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return chain;
}

/** Where a node sits: its theme, and the folders above it (a folder's chain includes itself). */
export interface Located {
  themeId: string;
  chain: string[];
}

export function locate(ref: NodeRef, folders: Folder[], docs: Pick<Doc, "id" | "themeId" | "folderId">[]): Located | null {
  if (ref.kind === "theme") return { themeId: ref.id, chain: [] };
  if (ref.kind === "folder") {
    const f = folders.find((x) => x.id === ref.id);
    return f ? { themeId: f.themeId, chain: folderChain(folders, f.id) } : null;
  }
  const d = docs.find((x) => x.id === ref.id);
  return d ? { themeId: d.themeId, chain: folderChain(folders, d.folderId) } : null;
}

/** How a node shows inside an opened theme or folder: the centre, one of its children, or not at all. */
export type ViewPoint = { kind: "center" } | { kind: "folder"; id: string } | { kind: "doc"; id: string };

/**
 * Resolve a node to what is drawn in the view of `themeId` opened at `folderId`
 * (null = the theme's top level). Things nested deeper show as the child folder
 * that holds them.
 */
export function viewPoint(
  ref: NodeRef,
  view: { themeId: string; folderId: string | null },
  folders: Folder[],
  docs: Pick<Doc, "id" | "themeId" | "folderId">[],
): ViewPoint | null {
  const at = locate(ref, folders, docs);
  if (!at || at.themeId !== view.themeId) return null;
  if (ref.kind === "theme") return view.folderId ? null : { kind: "center" };
  let rest = at.chain;
  if (view.folderId) {
    const i = at.chain.indexOf(view.folderId);
    if (i < 0) return null;
    rest = at.chain.slice(i + 1);
    if (ref.kind === "folder" && rest.length === 0) return { kind: "center" };
  }
  if (rest.length > 0) return { kind: "folder", id: rest[0] };
  return ref.kind === "doc" ? { kind: "doc", id: ref.id } : null;
}
