import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FileRepository } from "@/lib/data/file-repository";

function repo() {
  return new FileRepository(path.join(mkdtempSync(path.join(tmpdir(), "quanify-")), "db.json"));
}

describe("FileRepository", () => {
  it("creates a field on first use and reuses it case-insensitively", async () => {
    const r = repo();
    await r.createNote({ day: "2026-12-02", body: "a", field: { name: "Philosophy" } });
    await r.createNote({ day: "2026-12-02", body: "b", field: { name: "philosophy" } });
    const fields = await r.listFields();
    expect(fields).toHaveLength(1);
    expect(fields[0].colorIndex).toBe(0);
  });

  it("gives each new field the next colour", async () => {
    const r = repo();
    await r.createNote({ day: "2026-12-02", body: "a", field: { name: "Trading" } });
    await r.createNote({ day: "2026-12-02", body: "b", field: { name: "Logistics" } });
    const byName = Object.fromEntries((await r.listFields()).map((f) => [f.name, f.colorIndex]));
    expect(byName).toEqual({ Trading: 0, Logistics: 1 });
  });

  it("lists notes in a day range with field and annotations", async () => {
    const r = repo();
    const n = await r.createNote({ day: "2026-12-01", body: "old", field: { name: "X" } });
    await r.createNote({ day: "2026-12-02", body: "new", field: { name: "X" } });
    await r.addAnnotation(n.id, "2026-12-02", "later thought");
    const notes = await r.listNotes({ from: "2026-12-01", to: "2026-12-01" });
    expect(notes.map((x) => x.body)).toEqual(["old"]);
    expect(notes[0].field.name).toBe("X");
    expect(notes[0].annotations.map((a) => a.body)).toEqual(["later thought"]);
  });

  it("serialises concurrent writes without losing any", async () => {
    const r = repo();
    await Promise.all(
      Array.from({ length: 10 }, (_, i) => r.createNote({ day: "2026-12-02", body: `n${i}`, field: { name: "X" } })),
    );
    expect(await r.listNotes({ from: "2026-12-02", to: "2026-12-02" })).toHaveLength(10);
  });

  it("finds recent days before a day that have notes or a direction", async () => {
    const r = repo();
    await r.createNote({ day: "2026-11-28", body: "a", field: { name: "X" } });
    await r.setDirection("2026-11-30", "slow down");
    await r.setDirection("2026-12-02", "today");
    const days = await r.listRecentDays("2026-12-02", 5);
    expect(days.map((d) => d.day)).toEqual(["2026-11-30", "2026-11-28"]);
    expect(days[0].direction).toBe("slow down");
  });
});
