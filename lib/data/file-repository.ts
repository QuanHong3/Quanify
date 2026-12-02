import { byTime } from "@/lib/domain/day";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Annotation, Day, DayKey, Field, Note, NoteWithContext } from "@/lib/domain/types";
import type { NewNote, Repository } from "./repository";

interface Store {
  fields: Field[];
  notes: Note[];
  annotations: Annotation[];
  days: Day[];
}

const EMPTY: Store = { fields: [], notes: [], annotations: [], days: [] };

/**
 * Development store: one JSON file on disk. Used when Supabase is not
 * configured. Not suitable for serverless hosting, where the disk is not kept.
 */
export class FileRepository implements Repository {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly file: string = path.join(process.cwd(), ".data", "quanify.json")) {}

  private async read(): Promise<Store> {
    try {
      const raw = await fs.readFile(this.file, "utf8");
      return { ...EMPTY, ...(JSON.parse(raw) as Partial<Store>) };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return structuredClone(EMPTY);
      throw err;
    }
  }

  private async write(store: Store): Promise<void> {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(store, null, 2));
    await fs.rename(tmp, this.file);
  }

  /** Serialise read-modify-write cycles within this process. */
  private mutate<T>(fn: (store: Store) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const store = await this.read();
      const result = fn(store);
      await this.write(store);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async listFields(): Promise<Field[]> {
    const { fields } = await this.read();
    return [...fields].sort((a, b) => a.name.localeCompare(b.name));
  }

  async getDay(day: DayKey): Promise<Day> {
    const { days } = await this.read();
    return days.find((d) => d.day === day) ?? { day, direction: null, updatedAt: null };
  }

  setDirection(day: DayKey, direction: string | null): Promise<Day> {
    return this.mutate((store) => {
      const next: Day = { day, direction, updatedAt: new Date().toISOString() };
      store.days = [...store.days.filter((d) => d.day !== day), next];
      return next;
    });
  }

  createNote(input: NewNote): Promise<Note> {
    return this.mutate((store) => {
      const now = new Date().toISOString();
      let field: Field | undefined;
      if ("id" in input.field) {
        const id = input.field.id;
        field = store.fields.find((f) => f.id === id);
        if (!field) throw new Error("Unknown field.");
      } else {
        const name = input.field.name;
        field = store.fields.find((f) => f.name.toLowerCase() === name.toLowerCase());
        if (!field) {
          field = { id: randomUUID(), name, colorIndex: store.fields.length, createdAt: now };
          store.fields.push(field);
        }
      }
      const note: Note = {
        id: randomUUID(),
        fieldId: field.id,
        day: input.day,
        body: input.body,
        shared: false,
        createdAt: now,
      };
      store.notes.push(note);
      return note;
    });
  }

  addAnnotation(noteId: string, day: DayKey, body: string): Promise<Annotation> {
    return this.mutate((store) => {
      if (!store.notes.some((n) => n.id === noteId)) throw new Error("Unknown note.");
      const annotation: Annotation = {
        id: randomUUID(),
        noteId,
        day,
        body,
        createdAt: new Date().toISOString(),
      };
      store.annotations.push(annotation);
      return annotation;
    });
  }

  async listNotes(range: { from: DayKey; to: DayKey }): Promise<NoteWithContext[]> {
    const store = await this.read();
    const fields = new Map(store.fields.map((f) => [f.id, f]));
    return store.notes
      .filter((n) => n.day >= range.from && n.day <= range.to)
      .sort((a, b) => byTime(b.createdAt, a.createdAt))
      .map((n) => ({
        ...n,
        field: fields.get(n.fieldId)!,
        annotations: store.annotations
          .filter((a) => a.noteId === n.id)
          .sort((a, b) => byTime(a.createdAt, b.createdAt)),
      }));
  }

  async listRecentDays(before: DayKey, limit: number): Promise<Day[]> {
    const store = await this.read();
    const keys = new Set<DayKey>();
    for (const d of store.days) if (d.day < before && d.direction) keys.add(d.day);
    for (const n of store.notes) if (n.day < before) keys.add(n.day);
    return [...keys]
      .sort()
      .reverse()
      .slice(0, limit)
      .map((day) => store.days.find((d) => d.day === day) ?? { day, direction: null, updatedAt: null });
  }
}
