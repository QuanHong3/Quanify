import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { FileAccounts, FileRepository } from "@/lib/data/file-repository";
import { UsernameTakenError } from "@/lib/data/repository";
import { checkPassword, hashPassword } from "@/lib/auth/password";

const freshFile = () => path.join(mkdtempSync(path.join(tmpdir(), "quanify-acct-")), "db.json");

describe("accounts", () => {
  it("creates an account and finds it by username, ignoring case", async () => {
    const accounts = new FileAccounts(freshFile());
    const made = await accounts.createAccount({ username: "Mai", passwordHash: "h", email: null });
    const found = await accounts.findByUsername("mai");
    expect(found?.id).toBe(made.id);
    expect(found?.passwordHash).toBe("h");
    expect(await accounts.getAccount(made.id)).toMatchObject({ username: "Mai", isShowcase: false });
  });

  it("refuses a username that is taken", async () => {
    const accounts = new FileAccounts(freshFile());
    await accounts.createAccount({ username: "mai", passwordHash: "h", email: null });
    await expect(accounts.createAccount({ username: "MAI", passwordHash: "x", email: null })).rejects.toBeInstanceOf(
      UsernameTakenError,
    );
  });

  it("hashes passwords so only the right one matches", async () => {
    const hash = await hashPassword("river-mango-lamp");
    expect(hash).not.toContain("river");
    expect(await checkPassword("river-mango-lamp", hash)).toBe(true);
    expect(await checkPassword("river-mango-lam", hash)).toBe(false);
  });
});

describe("spaces", () => {
  it("keeps each account's themes, files and days apart", async () => {
    const file = freshFile();
    const a = new FileRepository(file, "account-a");
    const b = new FileRepository(file, "account-b");

    const music = await a.createTheme("Music");
    const doc = await a.createDoc({ themeId: music.id, folderId: null, title: "Scales", kind: "note" });
    await a.setDirection("2026-12-12", "Practise");

    expect(await b.listThemes()).toEqual([]);
    expect(await b.getTheme(music.id)).toBeNull();
    expect(await b.getDoc(doc.id)).toBeNull();
    expect((await b.getDay("2026-12-12")).direction).toBeNull();
    await expect(b.updateDoc(doc.id, { title: "Mine now" })).rejects.toThrow();

    // The same theme name is fine in another space.
    await b.createTheme("Music");
    expect((await a.listThemes()).map((t) => t.name)).toEqual(["Music"]);
    expect((await b.listThemes()).map((t) => t.name)).toEqual(["Music"]);
    expect((await a.getDoc(doc.id))?.title).toBe("Scales");
  });

  it("gives each account its own centre planet, named on first use", async () => {
    const file = freshFile();
    const a = new FileRepository(file, "account-a");
    expect(await a.findSelfTheme()).toBeNull();
    const self = await a.selfTheme("Linh");
    expect(self.name).toBe("Linh");
    expect((await a.findSelfTheme())?.id).toBe(self.id);
    expect(await new FileRepository(file, "account-b").findSelfTheme()).toBeNull();
  });

  it("hands data from before accounts to a claimable showcase space", async () => {
    const file = freshFile();
    writeFileSync(
      file,
      JSON.stringify({
        themes: [{ id: "t1", name: "Philosophy", colorIndex: 0, createdAt: "2026-12-01T00:00:00Z" }],
        folders: [],
        docs: [],
        notes: [],
        annotations: [],
        days: [],
        connections: [],
      }),
    );
    const accounts = new FileAccounts(file);
    const showcase = await accounts.showcase();
    expect(showcase).toMatchObject({ username: null, isShowcase: true });
    expect((await new FileRepository(file, showcase!.id).listThemes()).map((t) => t.name)).toEqual(["Philosophy"]);
    expect(await accounts.findByUsername("quan")).toBeNull();

    const claimed = await accounts.claimShowcase({ username: "quan", passwordHash: "h", email: null });
    expect(claimed?.id).toBe(showcase!.id);
    expect((await accounts.findByUsername("QUAN"))?.id).toBe(showcase!.id);
    // Only once.
    expect(await accounts.claimShowcase({ username: "other", passwordHash: "h", email: null })).toBeNull();
  });
});
