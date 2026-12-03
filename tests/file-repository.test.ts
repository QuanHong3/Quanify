import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FileRepository } from "@/lib/data/file-repository";
import { NotFoundError, ThemeNameTakenError } from "@/lib/data/repository";

function makeRepo() {
  return repo();
}

function repo() {
  return new FileRepository(path.join(mkdtempSync(path.join(tmpdir(), "quanify-")), "db.json"));
}

describe("FileRepository", () => {
  it("creates a field on first use and reuses it case-insensitively", async () => {
    const r = repo();
    await r.createNote({ day: "2026-12-02", body: "a", theme: { name: "Philosophy" } });
    await r.createNote({ day: "2026-12-02", body: "b", theme: { name: "philosophy" } });
    const fields = await r.listThemes();
    expect(fields).toHaveLength(1);
    expect(fields[0].colorIndex).toBe(0);
  });

  it("gives each new field the next colour", async () => {
    const r = repo();
    await r.createNote({ day: "2026-12-02", body: "a", theme: { name: "Trading" } });
    await r.createNote({ day: "2026-12-02", body: "b", theme: { name: "Logistics" } });
    const byName = Object.fromEntries((await r.listThemes()).map((f) => [f.name, f.colorIndex]));
    expect(byName).toEqual({ Trading: 0, Logistics: 1 });
  });

  it("lists notes in a day range with field and annotations", async () => {
    const r = repo();
    const n = await r.createNote({ day: "2026-12-01", body: "old", theme: { name: "X" } });
    await r.createNote({ day: "2026-12-02", body: "new", theme: { name: "X" } });
    await r.addAnnotation(n.id, "2026-12-02", "later thought");
    const notes = await r.listNotes({ from: "2026-12-01", to: "2026-12-01" });
    expect(notes.map((x) => x.body)).toEqual(["old"]);
    expect(notes[0].theme.name).toBe("X");
    expect(notes[0].annotations.map((a) => a.body)).toEqual(["later thought"]);
  });

  it("serialises concurrent writes without losing any", async () => {
    const r = repo();
    await Promise.all(
      Array.from({ length: 10 }, (_, i) => r.createNote({ day: "2026-12-02", body: `n${i}`, theme: { name: "X" } })),
    );
    expect(await r.listNotes({ from: "2026-12-02", to: "2026-12-02" })).toHaveLength(10);
  });

  it("finds recent days before a day that have notes or a direction", async () => {
    const r = repo();
    await r.createNote({ day: "2026-11-28", body: "a", theme: { name: "X" } });
    await r.setDirection("2026-11-30", "slow down");
    await r.setDirection("2026-12-02", "today");
    const days = await r.listRecentDays("2026-12-02", 5);
    expect(days.map((d) => d.day)).toEqual(["2026-11-30", "2026-11-28"]);
    expect(days[0].direction).toBe("slow down");
  });
});

describe("FileRepository library", () => {
  it("nests folders and files inside a theme", async () => {
    const r = repo();
    const t = await r.createTheme("Philosophy");
    const outer = await r.createFolder(t.id, null, "Stoics");
    const inner = await r.createFolder(t.id, outer.id, "Seneca");
    const doc = await r.createDoc({ themeId: t.id, folderId: inner.id, title: "On time", kind: "lesson" });
    expect((await r.listFolders(t.id)).find((f) => f.id === inner.id)?.parentId).toBe(outer.id);
    expect(doc.folderId).toBe(inner.id);
    const counts = await r.themeCounts();
    expect(counts[0]).toMatchObject({ folders: 2, lessons: 1, notes: 0, captured: 0 });
  });

  it("refuses a folder from another theme", async () => {
    const r = repo();
    const a = await r.createTheme("A");
    const b = await r.createTheme("B");
    const fa = await r.createFolder(a.id, null, "x");
    await expect(r.createFolder(b.id, fa.id, "y")).rejects.toThrow("Folder not found");
    await expect(r.createDoc({ themeId: b.id, folderId: fa.id, title: "t", kind: "note" })).rejects.toThrow();
  });

  it("only deletes empty folders", async () => {
    const r = repo();
    const t = await r.createTheme("T");
    const f = await r.createFolder(t.id, null, "F");
    const d = await r.createDoc({ themeId: t.id, folderId: f.id, title: "x", kind: "note" });
    await expect(r.deleteFolder(f.id)).rejects.toThrow("Only empty folders");
    await r.deleteDoc(d.id);
    await r.deleteFolder(f.id);
    expect(await r.listFolders(t.id)).toEqual([]);
  });

  it("edits files and keeps their place", async () => {
    const r = repo();
    const t = await r.createTheme("T");
    const d = await r.createDoc({ themeId: t.id, folderId: null, title: "Draft", kind: "note" });
    const u = await r.updateDoc(d.id, { title: "Final", body: "text", kind: "lesson" });
    expect(u).toMatchObject({ title: "Final", body: "text", kind: "lesson", folderId: null });
    expect(Date.parse(u.updatedAt)).toBeGreaterThanOrEqual(Date.parse(d.updatedAt));
  });

  it("keeps morning direction and evening reflection on the same day", async () => {
    const r = repo();
    await r.setDirection("2026-12-02", "Move");
    await r.setReflection("2026-12-02", "Moved");
    expect(await r.getDay("2026-12-02")).toMatchObject({ direction: "Move", reflection: "Moved" });
  });
});

describe("FileRepository self theme and Gallery", () => {
  it("creates the self theme once, outside the colour cycle", async () => {
    const repo = makeRepo();
    const a = await repo.selfTheme();
    const b = await repo.selfTheme();
    expect(a.id).toBe(b.id);
    expect(a.isSelf).toBe(true);
    const first = await repo.createTheme("Music");
    expect(first.colorIndex).toBe(0);
    expect(first.isSelf).toBe(false);
  });

  it("lists only shared files in the Gallery, with their theme", async () => {
    const repo = makeRepo();
    const theme = await repo.createTheme("Music");
    const kept = await repo.createDoc({ themeId: theme.id, folderId: null, title: "Private", kind: "note" });
    const shown = await repo.createDoc({ themeId: theme.id, folderId: null, title: "Public", kind: "lesson" });
    await repo.updateDoc(shown.id, { shared: true });
    const shared = await repo.listSharedDocs();
    expect(shared.map((d) => d.title)).toEqual(["Public"]);
    expect(shared[0].themeName).toBe("Music");
    expect(shared.some((d) => d.id === kept.id)).toBe(false);
  });

  it("renames a theme and saves its description", async () => {
    const r = repo();
    const t = await r.createTheme("Philosphy");
    expect(t.description).toBeNull();
    const updated = await r.updateTheme(t.id, { name: "Philosophy", description: "How to live." });
    expect(updated).toMatchObject({ name: "Philosophy", description: "How to live.", colorIndex: t.colorIndex });
    expect(await r.getTheme(t.id)).toMatchObject({ name: "Philosophy", description: "How to live." });
    // Leaving a field out keeps it.
    await r.updateTheme(t.id, { description: null });
    expect(await r.getTheme(t.id)).toMatchObject({ name: "Philosophy", description: null });
  });

  it("refuses a theme name another theme already has, ignoring case", async () => {
    const r = repo();
    await r.createTheme("Music");
    const t = await r.createTheme("Art");
    await expect(r.updateTheme(t.id, { name: "music" })).rejects.toThrow(ThemeNameTakenError);
    // Changing only the case of its own name is fine.
    await expect(r.updateTheme(t.id, { name: "ART" })).resolves.toMatchObject({ name: "ART" });
  });

  it("renames a folder and saves its description", async () => {
    const r = repo();
    const t = await r.createTheme("Philosophy");
    const f = await r.createFolder(t.id, null, "Stoic");
    expect(f.description).toBeNull();
    await r.updateFolder(f.id, { name: "Stoics", description: "Seneca, Epictetus, Marcus." });
    expect(await r.listFolders(t.id)).toMatchObject([{ id: f.id, name: "Stoics", description: "Seneca, Epictetus, Marcus." }]);
    await expect(r.updateFolder("missing", { name: "x" })).rejects.toThrow(NotFoundError);
  });
});

describe("FileRepository on a busy disk", () => {
  it("survives many reads and writes at the same moment", async () => {
    const r = repo();
    const t = await r.createTheme("Busy");
    const work: Promise<unknown>[] = [];
    for (let i = 0; i < 40; i++) {
      work.push(r.createFolder(t.id, null, `F${i}`));
      work.push(r.listThemes());
      work.push(r.listFolders(t.id));
    }
    await Promise.all(work);
    expect(await r.listFolders(t.id)).toHaveLength(40);
  });
});
