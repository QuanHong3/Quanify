import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { byTime } from "@/lib/domain/day";
import { wordCount } from "@/lib/domain/words";
import { SELF_NAME } from "@/lib/domain/self";
import type {
  Annotation,
  Connection,
  Journey,
  JourneyStep,
  JourneyNote,
  Day,
  DayKey,
  Doc,
  Folder,
  NodeRef,
  Note,
  NoteWithContext,
  Surface,
  Theme,
  ThemeCounts,
} from "@/lib/domain/types";
import { subtreeIds } from "@/lib/library/tree";
import {
  FolderNotEmptyError,
  InvalidMoveError,
  NotFoundError,
  ThemeNameTakenError,
  sameRef,
  type DocPatch,
  type NewDoc,
  type NewNote,
  type PlacePatch,
  type Repository,
  type SharedDoc,
  type Account,
  type AccountStore,
  type NewAccount,
  UsernameTakenError,
} from "./repository";

/** A theme as kept on disk: the picture lives with it but is only read on its own. */
type StoredTheme = Omit<Theme, "position" | "look" | "isSelf" | "description"> & {
  isSelf?: boolean;
  description?: string | null;
  position?: Theme["position"];
  look?: Theme["look"];
  image?: string | null;
};

const publicTheme = (t: StoredTheme): Theme => ({
  id: t.id,
  name: t.name,
  colorIndex: t.colorIndex,
  position: t.position ?? null,
  look: t.look ?? { surface: null, imageStamp: null },
  isSelf: t.isSelf ?? false,
  description: t.description ?? null,
  createdAt: t.createdAt,
});

interface Store {
  themes: StoredTheme[];
  folders: Folder[];
  docs: Doc[];
  notes: Note[];
  annotations: Annotation[];
  days: Day[];
  connections: Connection[];
  journeys: Journey[];
  steps: JourneyStep[];
  journeyNotes: JourneyNote[];
}

/** An account as kept on disk. */
type StoredAccount = Account & { passwordHash: string | null };

/** The whole file: every account's rows, each stamped with ownerId. */
type FullStore = { [K in keyof Store]: (Store[K][number] & { ownerId?: string })[] } & { accounts: StoredAccount[] };

const SPACE_KEYS = ["themes", "folders", "docs", "notes", "annotations", "days", "connections", "journeys", "steps", "journeyNotes"] as const;

const EMPTY: FullStore = { themes: [], folders: [], docs: [], notes: [], annotations: [], days: [], connections: [], journeys: [], steps: [], journeyNotes: [], accounts: [] };

/** Read the file, waiting out the brief Windows lock while it is being replaced. */
async function readRetrying(file: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fs.readFile(file, "utf8");
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if ((code !== "EPERM" && code !== "EACCES" && code !== "EBUSY") || attempt >= 8) throw err;
      await new Promise((r) => setTimeout(r, 25 * 2 ** attempt));
    }
  }
}

/** Drop every connection that touches one of these nodes. */
function unlink(store: Store, gone: (ref: NodeRef) => boolean) {
  store.connections = store.connections.filter((c) => !gone(c.a) && !gone(c.b));
}

const blankDay = (day: DayKey): Day => ({ day, direction: null, reflection: null, updatedAt: null });

/**
 * The JSON file itself, shared by every account's view of it. One per path, so
 * all views share one write queue.
 */
class FileStore {
  private static readonly open = new Map<string, FileStore>();
  static at(file: string): FileStore {
    let store = FileStore.open.get(file);
    if (!store) FileStore.open.set(file, (store = new FileStore(file)));
    return store;
  }

  private queue: Promise<unknown> = Promise.resolve();
  private constructor(readonly file: string) {}

  async read(): Promise<FullStore> {
    let store: FullStore;
    try {
      const raw = JSON.parse(await readRetrying(this.file)) as Partial<FullStore> & { fields?: StoredTheme[] };
      store = { ...structuredClone(EMPTY), ...raw };
      // Early development data used "fields" for themes.
      if (raw.fields && !raw.themes) store.themes = raw.fields;
      store.notes = store.notes.map((n) => ({ ...n, themeId: n.themeId ?? (n as unknown as { fieldId: string }).fieldId }));
      store.days = store.days.map((d) => ({ ...blankDay(d.day), ...d }));
      // Folders saved before descriptions existed.
      store.folders = store.folders.map((f) => ({ ...f, description: f.description ?? null }));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      store = structuredClone(EMPTY);
    }
    // Rows saved before accounts existed belong to the original (showcase) space.
    const legacy = SPACE_KEYS.some((k) => store[k].some((r) => !r.ownerId));
    if (legacy) {
      let showcase = store.accounts.find((a) => a.isShowcase);
      if (!showcase) {
        showcase = { id: randomUUID(), username: null, email: null, passwordHash: null, isShowcase: true, createdAt: new Date().toISOString() };
        store.accounts.push(showcase);
      }
      for (const k of SPACE_KEYS) for (const r of store[k]) r.ownerId ??= showcase.id;
      // Save it, so the showcase keeps one id from now on.
      await this.write(store);
    }
    return store;
  }

  private async write(store: FullStore): Promise<void> {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    // A unique temp name, so two writes never share one file.
    const tmp = `${this.file}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(store, null, 2));
    // On Windows, antivirus, search indexing or a reader can lock the file for a
    // moment, and the rename fails with EPERM/EBUSY/EACCES. Wait and try again.
    for (let attempt = 0; ; attempt++) {
      try {
        await fs.rename(tmp, this.file);
        return;
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        const locked = code === "EPERM" || code === "EBUSY" || code === "EACCES";
        if (!locked || attempt >= 8) {
          await fs.rm(tmp, { force: true });
          throw err;
        }
        await new Promise((r) => setTimeout(r, 25 * 2 ** attempt));
      }
    }
  }

  /** Serialise read-modify-write cycles within this process. */
  mutate<T>(fn: (store: FullStore) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const store = await this.read();
      const result = fn(store);
      await this.write(store);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}

/** One account's rows out of the whole file. Rows are shared objects, so edits to them carry over. */
function viewOf(full: FullStore, owner: string): Store {
  const view = {} as Store;
  for (const k of SPACE_KEYS) (view as unknown as Record<string, unknown>)[k] = full[k].filter((r) => r.ownerId === owner);
  return view;
}

/** Put an account's (possibly changed) rows back into the whole file. */
function mergeBack(full: FullStore, view: Store, owner: string) {
  for (const k of SPACE_KEYS) {
    const mine = (view[k] as (Store[typeof k][number] & { ownerId?: string })[]).map((r) => {
      r.ownerId = owner;
      return r;
    });
    (full as Record<string, unknown>)[k] = [...full[k].filter((r) => r.ownerId !== owner), ...mine];
  }
}

const publicAccount = (a: StoredAccount): Account => ({
  id: a.id,
  username: a.username,
  email: a.email,
  isShowcase: a.isShowcase,
  createdAt: a.createdAt,
});

/** Accounts kept in the development file. */
export class FileAccounts implements AccountStore {
  private readonly store: FileStore;

  constructor(file: string = path.join(process.cwd(), ".data", "quanify.json")) {
    this.store = FileStore.at(file);
  }

  async getAccount(id: string): Promise<Account | null> {
    const a = (await this.store.read()).accounts.find((a) => a.id === id);
    return a ? publicAccount(a) : null;
  }

  async findByUsername(username: string): Promise<(Account & { passwordHash: string }) | null> {
    const lower = username.toLowerCase();
    const a = (await this.store.read()).accounts.find((a) => a.username?.toLowerCase() === lower);
    return a && a.passwordHash ? { ...publicAccount(a), passwordHash: a.passwordHash } : null;
  }

  createAccount(input: NewAccount): Promise<Account> {
    return this.store.mutate((store) => {
      const lower = input.username.toLowerCase();
      if (store.accounts.some((a) => a.username?.toLowerCase() === lower)) throw new UsernameTakenError();
      const account: StoredAccount = { id: randomUUID(), ...input, isShowcase: false, createdAt: new Date().toISOString() };
      store.accounts.push(account);
      return publicAccount(account);
    });
  }

  async showcase(): Promise<Account | null> {
    const a = (await this.store.read()).accounts.find((a) => a.isShowcase);
    return a ? publicAccount(a) : null;
  }

  claimShowcase(input: NewAccount): Promise<Account | null> {
    return this.store.mutate((store) => {
      const showcase = store.accounts.find((a) => a.isShowcase && !a.username);
      if (!showcase) return null;
      const lower = input.username.toLowerCase();
      if (store.accounts.some((a) => a.username?.toLowerCase() === lower)) throw new UsernameTakenError();
      Object.assign(showcase, input);
      return publicAccount(showcase);
    });
  }
}

/**
 * Development store: one JSON file on disk. Used when Supabase is not
 * configured. Not suitable for serverless hosting, where the disk is not kept.
 * Each instance sees one account's space.
 */
export class FileRepository implements Repository {
  private readonly backend: FileStore;

  constructor(
    private readonly file: string = path.join(process.cwd(), ".data", "quanify.json"),
    private readonly owner: string = "local",
  ) {
    this.backend = FileStore.at(file);
  }

  private async read(): Promise<Store> {
    return viewOf(await this.backend.read(), this.owner);
  }

  private mutate<T>(fn: (store: Store) => T): Promise<T> {
    return this.backend.mutate((full) => {
      const view = viewOf(full, this.owner);
      const result = fn(view);
      mergeBack(full, view, this.owner);
      return result;
    });
  }

  private static findOrCreateTheme(store: Store, name: string): StoredTheme {
    const existing = store.themes.find((t) => t.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const theme: StoredTheme = { id: randomUUID(), name, colorIndex: store.themes.filter((t) => !t.isSelf).length, position: null, look: { surface: null, imageStamp: null }, createdAt: new Date().toISOString() };
    store.themes.push(theme);
    return theme;
  }

  // Themes

  async listThemes(): Promise<Theme[]> {
    const { themes } = await this.read();
    return themes.map(publicTheme).sort((a, b) => a.name.localeCompare(b.name));
  }

  async getTheme(id: string): Promise<Theme | null> {
    const { themes } = await this.read();
    const t = themes.find((t) => t.id === id);
    return t ? publicTheme(t) : null;
  }

  createTheme(name: string): Promise<Theme> {
    return this.mutate((store) => publicTheme(FileRepository.findOrCreateTheme(store, name)));
  }

  async findSelfTheme(): Promise<Theme | null> {
    const self = (await this.read()).themes.find((t) => t.isSelf);
    return self ? publicTheme(self) : null;
  }

  selfTheme(name: string = SELF_NAME): Promise<Theme> {
    return this.mutate((store) => {
      let self = store.themes.find((t) => t.isSelf);
      if (!self) {
        self = { id: randomUUID(), name, colorIndex: -1, isSelf: true, createdAt: new Date().toISOString() };
        store.themes.push(self);
      }
      return publicTheme(self);
    });
  }

  setThemePosition(id: string, x: number, y: number): Promise<void> {
    return this.mutate((store) => {
      const theme = store.themes.find((t) => t.id === id);
      if (!theme) throw new NotFoundError("Theme");
      theme.position = { x, y };
    });
  }

  setThemeLook(id: string, look: { surface: Surface | null; image?: string | null }): Promise<void> {
    return this.mutate((store) => {
      const theme = store.themes.find((t) => t.id === id);
      if (!theme) throw new NotFoundError("Theme");
      const stamp = theme.look?.imageStamp ?? null;
      theme.look = { surface: look.surface, imageStamp: look.image === undefined ? stamp : look.image ? new Date().toISOString() : null };
      if (look.image !== undefined) theme.image = look.image;
    });
  }

  updateTheme(id: string, patch: PlacePatch): Promise<Theme> {
    return this.mutate((store) => {
      const theme = store.themes.find((t) => t.id === id);
      if (!theme) throw new NotFoundError("Theme");
      if (patch.name !== undefined) {
        const lower = patch.name.toLowerCase();
        if (store.themes.some((t) => t.id !== id && t.name.toLowerCase() === lower)) throw new ThemeNameTakenError();
        theme.name = patch.name;
      }
      if (patch.description !== undefined) theme.description = patch.description;
      return publicTheme(theme);
    });
  }

  async getThemeImage(id: string): Promise<string | null> {
    const { themes } = await this.read();
    return themes.find((t) => t.id === id)?.image ?? null;
  }

  async themeCounts(): Promise<ThemeCounts[]> {
    const store = await this.read();
    return store.themes.map((t) => ({
      themeId: t.id,
      folders: store.folders.filter((f) => f.themeId === t.id).length,
      notes: store.docs.filter((d) => d.themeId === t.id && d.kind === "note").length,
      lessons: store.docs.filter((d) => d.themeId === t.id && d.kind === "lesson").length,
      captured: store.notes.filter((n) => n.themeId === t.id).length,
      words:
        store.docs.filter((d) => d.themeId === t.id).reduce((sum, d) => sum + wordCount(d.body), 0) +
        store.notes.filter((n) => n.themeId === t.id).reduce((sum, n) => sum + wordCount(n.body), 0),
    }));
  }

  // Library

  async listFolders(themeId: string): Promise<Folder[]> {
    const { folders } = await this.read();
    return folders.filter((f) => f.themeId === themeId).sort((a, b) => a.name.localeCompare(b.name));
  }

  createFolder(themeId: string, parentId: string | null, name: string): Promise<Folder> {
    return this.mutate((store) => {
      if (!store.themes.some((t) => t.id === themeId)) throw new NotFoundError("Theme");
      if (parentId && !store.folders.some((f) => f.id === parentId && f.themeId === themeId)) {
        throw new NotFoundError("Folder");
      }
      const folder: Folder = { id: randomUUID(), themeId, parentId, name, description: null, createdAt: new Date().toISOString() };
      store.folders.push(folder);
      return folder;
    });
  }

  updateFolder(id: string, patch: PlacePatch): Promise<Folder> {
    return this.mutate((store) => {
      const folder = store.folders.find((f) => f.id === id);
      if (!folder) throw new NotFoundError("Folder");
      if (patch.name !== undefined) folder.name = patch.name;
      if (patch.description !== undefined) folder.description = patch.description;
      return { ...folder };
    });
  }

  deleteFolder(id: string): Promise<void> {
    return this.mutate((store) => {
      if (!store.folders.some((f) => f.id === id)) throw new NotFoundError("Folder");
      if (store.folders.some((f) => f.parentId === id) || store.docs.some((d) => d.folderId === id)) {
        throw new FolderNotEmptyError();
      }
      store.folders = store.folders.filter((f) => f.id !== id);
      unlink(store, (r) => r.kind === "folder" && r.id === id);
    });
  }

  moveFolder(id: string, to: { themeId: string; parentId: string | null }): Promise<Folder> {
    return this.mutate((store) => {
      const folder = store.folders.find((f) => f.id === id);
      if (!folder) throw new NotFoundError("Folder");
      if (!store.themes.some((t) => t.id === to.themeId)) throw new NotFoundError("Theme");
      const inside = subtreeIds(store.folders, id);
      if (to.parentId) {
        const parent = store.folders.find((f) => f.id === to.parentId);
        if (!parent || parent.themeId !== to.themeId) throw new NotFoundError("Folder");
        if (inside.has(parent.id)) throw new InvalidMoveError();
      }
      folder.parentId = to.parentId;
      for (const f of store.folders) if (inside.has(f.id)) f.themeId = to.themeId;
      for (const d of store.docs) if (d.folderId && inside.has(d.folderId)) d.themeId = to.themeId;
      return { ...folder };
    });
  }

  folderToTheme(id: string): Promise<Theme> {
    return this.mutate((store) => {
      const folder = store.folders.find((f) => f.id === id);
      if (!folder) throw new NotFoundError("Folder");
      if (store.themes.some((t) => t.name.toLowerCase() === folder.name.toLowerCase())) throw new ThemeNameTakenError();
      const theme = FileRepository.findOrCreateTheme(store, folder.name);
      theme.description = folder.description;
      const inside = subtreeIds(store.folders, id);
      for (const f of store.folders) {
        if (!inside.has(f.id)) continue;
        f.themeId = theme.id;
        if (f.parentId === id) f.parentId = null;
      }
      for (const d of store.docs) {
        if (!d.folderId || !inside.has(d.folderId)) continue;
        d.themeId = theme.id;
        if (d.folderId === id) d.folderId = null;
      }
      store.folders = store.folders.filter((f) => f.id !== id);
      // Lines drawn to the folder now go to the new theme.
      for (const c of store.connections) {
        for (const end of [c.a, c.b]) {
          if (end.kind === "folder" && end.id === id) {
            end.kind = "theme";
            end.id = theme.id;
          }
        }
      }
      store.connections = store.connections.filter((c) => !sameRef(c.a, c.b));
      return publicTheme(theme);
    });
  }

  async listDocs(themeId: string): Promise<Doc[]> {
    const { docs } = await this.read();
    return docs.filter((d) => d.themeId === themeId).sort((a, b) => a.title.localeCompare(b.title));
  }

  async getDoc(id: string): Promise<Doc | null> {
    const { docs } = await this.read();
    return docs.find((d) => d.id === id) ?? null;
  }

  createDoc(input: NewDoc): Promise<Doc> {
    return this.mutate((store) => {
      if (!store.themes.some((t) => t.id === input.themeId)) throw new NotFoundError("Theme");
      if (input.folderId && !store.folders.some((f) => f.id === input.folderId && f.themeId === input.themeId)) {
        throw new NotFoundError("Folder");
      }
      const now = new Date().toISOString();
      const doc: Doc = {
        id: randomUUID(),
        themeId: input.themeId,
        folderId: input.folderId,
        title: input.title,
        body: input.body ?? "",
        kind: input.kind,
        shared: false,
        createdAt: now,
        updatedAt: now,
      };
      store.docs.push(doc);
      return doc;
    });
  }

  updateDoc(id: string, patch: DocPatch): Promise<Doc> {
    return this.mutate((store) => {
      const doc = store.docs.find((d) => d.id === id);
      if (!doc) throw new NotFoundError("File");
      Object.assign(doc, patch, { updatedAt: new Date().toISOString() });
      return { ...doc };
    });
  }

  /** Pictures live next to the store, one small JSON file each, so the main file stays light. */
  private imageFile(id: string): string {
    return path.join(path.dirname(this.file), "images", `${id}.json`);
  }

  async saveDocImage(docId: string, dataUrl: string): Promise<{ id: string }> {
    const store = await this.read();
    if (!store.docs.some((d) => d.id === docId)) throw new NotFoundError("File");
    const id = randomUUID();
    const file = this.imageFile(id);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify({ docId, dataUrl }));
    return { id };
  }

  async getDocImage(id: string): Promise<{ docId: string; dataUrl: string } | null> {
    if (!/^[\w-]{1,64}$/.test(id)) return null;
    try {
      const image = JSON.parse(await readRetrying(this.imageFile(id))) as { docId: string; dataUrl: string };
      // Only pictures of this account's own files.
      return (await this.read()).docs.some((d) => d.id === image.docId) ? image : null;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  /** Remove the pictures that belonged to a deleted file. */
  private async dropDocImages(docId: string): Promise<void> {
    const dir = path.join(path.dirname(this.file), "images");
    let names: string[];
    try {
      names = await fs.readdir(dir);
    } catch {
      return;
    }
    for (const name of names) {
      const file = path.join(dir, name);
      try {
        const image = JSON.parse(await fs.readFile(file, "utf8")) as { docId?: string };
        if (image.docId === docId) await fs.rm(file, { force: true });
      } catch {
        // An unreadable picture file is left alone.
      }
    }
  }

  moveDoc(id: string, to: { themeId: string; folderId: string | null }): Promise<Doc> {
    return this.mutate((store) => {
      const doc = store.docs.find((d) => d.id === id);
      if (!doc) throw new NotFoundError("File");
      if (!store.themes.some((t) => t.id === to.themeId)) throw new NotFoundError("Theme");
      if (to.folderId && !store.folders.some((f) => f.id === to.folderId && f.themeId === to.themeId)) {
        throw new NotFoundError("Folder");
      }
      // Moving doesn't change the writing, so updatedAt stays as it was.
      doc.themeId = to.themeId;
      doc.folderId = to.folderId;
      return { ...doc };
    });
  }

  async listSharedDocs(): Promise<SharedDoc[]> {
    const store = await this.read();
    const themes = new Map(store.themes.map((t) => [t.id, t]));
    return store.docs
      .filter((d) => d.shared)
      .sort((a, b) => byTime(b.updatedAt, a.updatedAt))
      .map((d) => ({
        ...d,
        themeName: themes.get(d.themeId)?.name ?? "",
        themeColorIndex: themes.get(d.themeId)?.colorIndex ?? 0,
      }));
  }

  async deleteDoc(id: string): Promise<void> {
    await this.mutate((store) => {
      if (!store.docs.some((d) => d.id === id)) throw new NotFoundError("File");
      store.docs = store.docs.filter((d) => d.id !== id);
      unlink(store, (r) => r.kind === "doc" && r.id === id);
    });
    await this.dropDocImages(id);
  }

  // Connections

  async listConnections(): Promise<Connection[]> {
    const { connections } = await this.read();
    return [...connections].sort((x, y) => byTime(x.createdAt, y.createdAt));
  }

  createConnection(a: NodeRef, b: NodeRef): Promise<Connection> {
    return this.mutate((store) => {
      const exists = (r: NodeRef) =>
        r.kind === "theme"
          ? store.themes.some((t) => t.id === r.id)
          : r.kind === "folder"
            ? store.folders.some((f) => f.id === r.id)
            : store.docs.some((d) => d.id === r.id);
      if (!exists(a) || !exists(b)) throw new NotFoundError("Connection end");
      const found = store.connections.find(
        (c) => (sameRef(c.a, a) && sameRef(c.b, b)) || (sameRef(c.a, b) && sameRef(c.b, a)),
      );
      if (found) return { ...found };
      const connection: Connection = { id: randomUUID(), a: { ...a }, b: { ...b }, createdAt: new Date().toISOString() };
      store.connections.push(connection);
      return connection;
    });
  }

  deleteConnection(id: string): Promise<void> {
    return this.mutate((store) => {
      store.connections = store.connections.filter((c) => c.id !== id);
    });
  }

  // Journeys

  async listJourneys(): Promise<Journey[]> {
    const { journeys } = await this.read();
    return [...journeys].sort((x, y) => byTime(x.createdAt, y.createdAt));
  }

  async getJourney(id: string): Promise<Journey | null> {
    const found = (await this.read()).journeys.find((j) => j.id === id);
    return found ? { ...found } : null;
  }

  createJourney(title: string): Promise<Journey> {
    return this.mutate((store) => {
      const journey: Journey = { id: randomUUID(), title, createdAt: new Date().toISOString() };
      store.journeys.push(journey);
      return { ...journey };
    });
  }

  renameJourney(id: string, title: string): Promise<void> {
    return this.mutate((store) => {
      const j = store.journeys.find((x) => x.id === id);
      if (!j) throw new NotFoundError("Journey");
      j.title = title;
    });
  }

  deleteJourney(id: string): Promise<void> {
    return this.mutate((store) => {
      store.journeys = store.journeys.filter((j) => j.id !== id);
      store.steps = store.steps.filter((st) => st.journeyId !== id);
      store.journeyNotes = store.journeyNotes.filter((n) => n.journeyId !== id);
    });
  }

  async listSteps(journeyId?: string): Promise<JourneyStep[]> {
    const { steps } = await this.read();
    return steps
      .filter((st) => !journeyId || st.journeyId === journeyId)
      .sort((x, y) => byTime(x.createdAt, y.createdAt))
      .map((st) => ({ ...st }));
  }

  addStep(journeyId: string, leadsTo: string | null, title: string): Promise<JourneyStep> {
    return this.mutate((store) => {
      if (!store.journeys.some((j) => j.id === journeyId)) throw new NotFoundError("Journey");
      if (leadsTo && !store.steps.some((st) => st.id === leadsTo && st.journeyId === journeyId)) {
        throw new NotFoundError("Step");
      }
      const step: JourneyStep = { id: randomUUID(), journeyId, leadsTo, title, doneAt: null, createdAt: new Date().toISOString() };
      store.steps.push(step);
      return { ...step };
    });
  }

  updateStep(id: string, patch: { title?: string; done?: boolean }): Promise<void> {
    return this.mutate((store) => {
      const st = store.steps.find((x) => x.id === id);
      if (!st) throw new NotFoundError("Step");
      if (patch.title !== undefined) st.title = patch.title;
      if (patch.done !== undefined) st.doneAt = patch.done ? (st.doneAt ?? new Date().toISOString()) : null;
    });
  }

  deleteStep(id: string): Promise<void> {
    return this.mutate((store) => {
      const st = store.steps.find((x) => x.id === id);
      if (!st) return;
      for (const before of store.steps) if (before.leadsTo === id) before.leadsTo = st.leadsTo;
      store.steps = store.steps.filter((x) => x.id !== id);
      for (const n of store.journeyNotes) if (n.stepId === id) n.stepId = null;
    });
  }

  async listJourneyNotes(journeyId: string): Promise<JourneyNote[]> {
    const { journeyNotes } = await this.read();
    return journeyNotes
      .filter((n) => n.journeyId === journeyId)
      .sort((x, y) => byTime(y.createdAt, x.createdAt))
      .map((n) => ({ ...n }));
  }

  addJourneyNote(journeyId: string, stepId: string | null, body: string): Promise<JourneyNote> {
    return this.mutate((store) => {
      if (!store.journeys.some((j) => j.id === journeyId)) throw new NotFoundError("Journey");
      if (stepId && !store.steps.some((st) => st.id === stepId && st.journeyId === journeyId)) throw new NotFoundError("Step");
      const note: JourneyNote = { id: randomUUID(), journeyId, stepId, body, createdAt: new Date().toISOString() };
      store.journeyNotes.push(note);
      return { ...note };
    });
  }

  deleteJourneyNote(id: string): Promise<void> {
    return this.mutate((store) => {
      store.journeyNotes = store.journeyNotes.filter((n) => n.id !== id);
    });
  }

  // Today

  async getDay(day: DayKey): Promise<Day> {
    const { days } = await this.read();
    return days.find((d) => d.day === day) ?? blankDay(day);
  }

  private patchDay(day: DayKey, patch: Partial<Pick<Day, "direction" | "reflection">>): Promise<Day> {
    return this.mutate((store) => {
      const current = store.days.find((d) => d.day === day) ?? blankDay(day);
      const next: Day = { ...current, ...patch, updatedAt: new Date().toISOString() };
      store.days = [...store.days.filter((d) => d.day !== day), next];
      return next;
    });
  }

  setDirection(day: DayKey, direction: string | null): Promise<Day> {
    return this.patchDay(day, { direction });
  }

  setReflection(day: DayKey, reflection: string | null): Promise<Day> {
    return this.patchDay(day, { reflection });
  }

  createNote(input: NewNote): Promise<Note> {
    return this.mutate((store) => {
      let theme: StoredTheme | undefined;
      if ("id" in input.theme) {
        const id = input.theme.id;
        theme = store.themes.find((t) => t.id === id);
        if (!theme) throw new NotFoundError("Theme");
      } else {
        theme = FileRepository.findOrCreateTheme(store, input.theme.name);
      }
      const note: Note = {
        id: randomUUID(),
        themeId: theme.id,
        day: input.day,
        body: input.body,
        shared: false,
        createdAt: new Date().toISOString(),
      };
      store.notes.push(note);
      return note;
    });
  }

  addAnnotation(noteId: string, day: DayKey, body: string): Promise<Annotation> {
    return this.mutate((store) => {
      if (!store.notes.some((n) => n.id === noteId)) throw new NotFoundError("Note");
      const annotation: Annotation = { id: randomUUID(), noteId, day, body, createdAt: new Date().toISOString() };
      store.annotations.push(annotation);
      return annotation;
    });
  }

  private withContext(store: Store, notes: Note[]): NoteWithContext[] {
    const themes = new Map(store.themes.map((t) => [t.id, publicTheme(t)]));
    return notes
      .sort((a, b) => byTime(b.createdAt, a.createdAt))
      .map((n) => ({
        ...n,
        theme: themes.get(n.themeId)!,
        annotations: store.annotations
          .filter((a) => a.noteId === n.id)
          .sort((a, b) => byTime(a.createdAt, b.createdAt)),
      }));
  }

  async listNotes(range: { from: DayKey; to: DayKey }): Promise<NoteWithContext[]> {
    const store = await this.read();
    return this.withContext(
      store,
      store.notes.filter((n) => n.day >= range.from && n.day <= range.to),
    );
  }

  async listThemeNotes(themeId: string): Promise<NoteWithContext[]> {
    const store = await this.read();
    return this.withContext(
      store,
      store.notes.filter((n) => n.themeId === themeId),
    );
  }

  async listRecentDays(before: DayKey, limit: number): Promise<Day[]> {
    const store = await this.read();
    const keys = new Set<DayKey>();
    for (const d of store.days) if (d.day < before && (d.direction || d.reflection)) keys.add(d.day);
    for (const n of store.notes) if (n.day < before) keys.add(n.day);
    return [...keys]
      .sort()
      .reverse()
      .slice(0, limit)
      .map((day) => store.days.find((d) => d.day === day) ?? blankDay(day));
  }
}
