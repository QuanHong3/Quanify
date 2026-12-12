import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FileRepository } from "@/lib/data/file-repository";
import { InvalidMoveError, ThemeNameTakenError } from "@/lib/data/repository";
import { viewPoint } from "@/lib/library/tree";

function repo() {
  return new FileRepository(path.join(mkdtempSync(path.join(tmpdir(), "quanify-")), "db.json"));
}

/** Quan > Attachment > Inner, with a file in each folder. */
async function setup() {
  const r = repo();
  const quan = await r.selfTheme();
  const other = await r.createTheme("Karma");
  const attachment = await r.createFolder(quan.id, null, "Attachment");
  const inner = await r.createFolder(quan.id, attachment.id, "Inner");
  const top = await r.createDoc({ themeId: quan.id, folderId: attachment.id, title: "Top", kind: "note" });
  const deep = await r.createDoc({ themeId: quan.id, folderId: inner.id, title: "Deep", kind: "note" });
  return { r, quan, other, attachment, inner, top, deep };
}

describe("moving folders", () => {
  it("moves a folder and everything inside it to another theme", async () => {
    const { r, quan, other, attachment, inner, top, deep } = await setup();
    await r.moveFolder(attachment.id, { themeId: other.id, parentId: null });
    expect((await r.listFolders(quan.id)).length).toBe(0);
    const moved = await r.listFolders(other.id);
    expect(moved.map((f) => f.name).sort()).toEqual(["Attachment", "Inner"]);
    expect(moved.find((f) => f.id === inner.id)?.parentId).toBe(attachment.id);
    expect((await r.getDoc(top.id))?.themeId).toBe(other.id);
    expect((await r.getDoc(deep.id))?.themeId).toBe(other.id);
  });

  it("moves a folder into another folder", async () => {
    const { r, quan, attachment } = await setup();
    const box = await r.createFolder(quan.id, null, "Box");
    const moved = await r.moveFolder(attachment.id, { themeId: quan.id, parentId: box.id });
    expect(moved.parentId).toBe(box.id);
  });

  it("refuses to move a folder into itself or its own subfolder", async () => {
    const { r, quan, attachment, inner } = await setup();
    await expect(r.moveFolder(attachment.id, { themeId: quan.id, parentId: attachment.id })).rejects.toThrow(InvalidMoveError);
    await expect(r.moveFolder(attachment.id, { themeId: quan.id, parentId: inner.id })).rejects.toThrow(InvalidMoveError);
  });

  it("turns a folder into a new theme, keeping what was inside", async () => {
    const { r, quan, attachment, inner, top, deep } = await setup();
    await r.updateFolder(attachment.id, { description: "How I bond." });
    await r.createConnection({ kind: "folder", id: attachment.id }, { kind: "theme", id: quan.id });
    const theme = await r.folderToTheme(attachment.id);
    expect(theme).toMatchObject({ name: "Attachment", description: "How I bond.", isSelf: false });
    expect(await r.listFolders(quan.id)).toEqual([]);
    expect(await r.listFolders(theme.id)).toMatchObject([{ id: inner.id, parentId: null }]);
    expect(await r.getDoc(top.id)).toMatchObject({ themeId: theme.id, folderId: null });
    expect(await r.getDoc(deep.id)).toMatchObject({ themeId: theme.id, folderId: inner.id });
    // The line to the folder now goes to the new theme.
    expect(await r.listConnections()).toMatchObject([{ a: { kind: "theme", id: theme.id }, b: { kind: "theme", id: quan.id } }]);
  });

  it("won't make a theme whose name is taken", async () => {
    const { r, quan } = await setup();
    const clash = await r.createFolder(quan.id, null, "karma");
    await expect(r.folderToTheme(clash.id)).rejects.toThrow(ThemeNameTakenError);
  });
});

describe("connections", () => {
  it("connects two things once, either way round, and forgets deleted ends", async () => {
    const { r, other, top } = await setup();
    const a = { kind: "doc" as const, id: top.id };
    const b = { kind: "theme" as const, id: other.id };
    const first = await r.createConnection(a, b);
    const again = await r.createConnection(b, a);
    expect(again.id).toBe(first.id);
    expect(await r.listConnections()).toHaveLength(1);
    await r.deleteDoc(top.id);
    expect(await r.listConnections()).toHaveLength(0);
  });

  it("removes a connection", async () => {
    const { r, other, attachment } = await setup();
    const c = await r.createConnection({ kind: "folder", id: attachment.id }, { kind: "theme", id: other.id });
    await r.deleteConnection(c.id);
    expect(await r.listConnections()).toEqual([]);
  });

  it("shows nested things as the child folder that holds them", async () => {
    const { r, quan, attachment, inner, deep } = await setup();
    const folders = await r.listFolders(quan.id);
    const docs = await r.listDocs(quan.id);
    const ref = { kind: "doc" as const, id: deep.id };
    expect(viewPoint(ref, { themeId: quan.id, folderId: null }, folders, docs)).toEqual({ kind: "folder", id: attachment.id });
    expect(viewPoint(ref, { themeId: quan.id, folderId: attachment.id }, folders, docs)).toEqual({ kind: "folder", id: inner.id });
    expect(viewPoint(ref, { themeId: quan.id, folderId: inner.id }, folders, docs)).toEqual({ kind: "doc", id: deep.id });
    expect(viewPoint({ kind: "folder", id: inner.id }, { themeId: quan.id, folderId: inner.id }, folders, docs)).toEqual({ kind: "center" });
    expect(viewPoint({ kind: "theme", id: quan.id }, { themeId: quan.id, folderId: null }, folders, docs)).toEqual({ kind: "center" });
  });
});

describe("moving files", () => {
  it("moves a file out of its folder, into another folder, or to another theme", async () => {
    const { r, quan, other, attachment, inner, deep } = await setup();
    expect(await r.moveDoc(deep.id, { themeId: quan.id, folderId: attachment.id })).toMatchObject({ folderId: attachment.id });
    expect(await r.moveDoc(deep.id, { themeId: quan.id, folderId: null })).toMatchObject({ themeId: quan.id, folderId: null });
    expect(await r.moveDoc(deep.id, { themeId: other.id, folderId: null })).toMatchObject({ themeId: other.id, folderId: null });
    // A folder must belong to the theme it's in.
    await expect(r.moveDoc(deep.id, { themeId: other.id, folderId: inner.id })).rejects.toThrow();
  });
});
