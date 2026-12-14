import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { FileRepository } from "@/lib/data/file-repository";
import { GOAL, layoutJourney } from "@/lib/journeys/layout";

const freshFile = () => path.join(mkdtempSync(path.join(tmpdir(), "quanify-journey-")), "db.json");

describe("journeys", () => {
  it("draws steps backwards from the goal and keeps the chain when a step is removed", async () => {
    const repo = new FileRepository(freshFile(), "me");
    const j = await repo.createJourney("Run a marathon");
    const last = await repo.addStep(j.id, null, "Run 30 km once");
    const mid = await repo.addStep(j.id, last.id, "Run 10 km");
    const first = await repo.addStep(j.id, mid.id, "Buy shoes");

    await repo.deleteStep(mid.id);
    const steps = await repo.listSteps(j.id);
    expect(steps.map((s) => s.title)).toEqual(["Run 30 km once", "Buy shoes"]);
    expect(steps.find((s) => s.id === first.id)?.leadsTo).toBe(last.id);
  });

  it("marks a step done and undone, keeping the first time it was done", async () => {
    const repo = new FileRepository(freshFile(), "me");
    const j = await repo.createJourney("Speak Japanese");
    const s = await repo.addStep(j.id, null, "Learn kana");
    await repo.updateStep(s.id, { done: true });
    const doneAt = (await repo.listSteps(j.id))[0].doneAt;
    expect(doneAt).not.toBeNull();
    await repo.updateStep(s.id, { done: true });
    expect((await repo.listSteps(j.id))[0].doneAt).toBe(doneAt);
    await repo.updateStep(s.id, { done: false });
    expect((await repo.listSteps(j.id))[0].doneAt).toBeNull();
  });

  it("keeps each account's journeys to itself", async () => {
    const file = freshFile();
    const mine = new FileRepository(file, "a");
    const theirs = new FileRepository(file, "b");
    const j = await mine.createJourney("Mine");
    expect(await theirs.listJourneys()).toEqual([]);
    await expect(theirs.addStep(j.id, null, "Sneak in")).rejects.toThrow();
    await mine.deleteJourney(j.id);
    expect(await mine.listJourneys()).toEqual([]);
  });

  it("keeps lessons per journey and lets go of a removed step's link", async () => {
    const repo = new FileRepository(freshFile(), "me");
    const j = await repo.createJourney("Write a book");
    const s = await repo.addStep(j.id, null, "Finish a draft");
    await repo.addJourneyNote(j.id, null, "Mornings work best.");
    await repo.addJourneyNote(j.id, s.id, "Drafts can be bad.");
    expect((await repo.listJourneyNotes(j.id)).map((n) => n.body)).toEqual(["Drafts can be bad.", "Mornings work best."]);
    await repo.deleteStep(s.id);
    expect((await repo.listJourneyNotes(j.id)).every((n) => n.stepId === null)).toBe(true);
    await repo.deleteJourney(j.id);
    expect(await repo.listJourneyNotes(j.id)).toEqual([]);
  });

  it("lays out branches under the star they lead to", () => {
    const at = "2026-01-01T00:00:00Z";
    const step = (id: string, leadsTo: string | null) => ({ id, journeyId: "j", leadsTo, title: id, doneAt: null, createdAt: at });
    const { stars, columns, rows } = layoutJourney([step("a", null), step("b", "a"), step("c", "a"), step("d", null)]);
    const by = Object.fromEntries(stars.map((s) => [s.id, s]));
    expect(rows).toBe(3);
    expect(columns).toBe(3);
    expect(by.a.x).toBe((by.b.x + by.c.x) / 2);
    expect(by.b.to).toBe("a");
    expect(by.d.to).toBe(GOAL);
    expect(by[GOAL].depth).toBe(0);
  });
});

import { nextStep } from "@/lib/journeys/next";

describe("next step on a journey", () => {
  const step = (id: string, leadsTo: string | null, done = false, at = "2026-12-01T00:00:00Z") => ({
    id,
    journeyId: "j",
    leadsTo,
    title: id,
    doneAt: done ? at : null,
    createdAt: at,
  });

  it("starts where the way begins, furthest from the goal", () => {
    const steps = [step("race", null), step("10k", "race"), step("shoes", "10k"), step("sleep", "race")];
    expect(nextStep(steps)?.id).toBe("shoes");
  });

  it("moves on once earlier steps are ticked, and is empty when all are", () => {
    const steps = [step("race", null), step("10k", "race"), step("shoes", "10k", true), step("sleep", "race", true)];
    expect(nextStep(steps)?.id).toBe("10k");
    expect(nextStep(steps.map((s) => ({ ...s, doneAt: "x" })))).toBeNull();
    expect(nextStep([])).toBeNull();
  });
});
