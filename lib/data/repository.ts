import type {
  Annotation,
  Connection,
  Journey,
  JourneyStep,
  JourneyNote,
  Day,
  DayKey,
  Doc,
  DocKind,
  Folder,
  NodeRef,
  Note,
  NoteWithContext,
  Surface,
  Theme,
  ThemeCounts,
} from "@/lib/domain/types";

/** Two refs point at the same thing. */
export const sameRef = (x: NodeRef, y: NodeRef) => x.kind === y.kind && x.id === y.id;

export interface NewNote {
  day: DayKey;
  body: string;
  /** Either an existing theme id or a new theme name. */
  theme: { id: string } | { name: string };
}

export interface NewDoc {
  themeId: string;
  folderId: string | null;
  title: string;
  body?: string;
  kind: DocKind;
}

/** A file shown in the public Gallery, with what the page needs about its theme. */
export type SharedDoc = Doc & { themeName: string; themeColorIndex: number };

/** Change a theme's or folder's name and/or description. undefined leaves that field as it is. */
export interface PlacePatch {
  name?: string;
  description?: string | null;
}

export interface DocPatch {
  title?: string;
  body?: string;
  kind?: DocKind;
  shared?: boolean;
}

/**
 * Storage boundary. Pages and actions only talk to this interface, so the
 * backing store (local file in development, Supabase in production) can change
 * without touching UI code.
 */
export interface Repository {
  // Themes
  listThemes(): Promise<Theme[]>;
  getTheme(id: string): Promise<Theme | null>;
  /** Returns the existing theme when the name is already taken (case-insensitive). */
  createTheme(name: string): Promise<Theme>;
  /** The self theme behind the centre planet, created on first use (with `name`, or the default). */
  selfTheme(name?: string): Promise<Theme>;
  /** The self theme, or null before the account has named its centre planet. */
  findSelfTheme(): Promise<Theme | null>;
  /** Remember where the owner placed a theme's planet on the map. */
  setThemePosition(id: string, x: number, y: number): Promise<void>;
  /** Change a planet's pattern, and set (data URL) or clear (null) its picture. undefined leaves it. */
  setThemeLook(id: string, look: { surface: Surface | null; image?: string | null }): Promise<void>;
  /** Rename a theme or change its description. Throws ThemeNameTakenError when another theme has the name. */
  updateTheme(id: string, patch: PlacePatch): Promise<Theme>;
  /** The planet picture as a data URL, or null. */
  getThemeImage(id: string): Promise<string | null>;
  themeCounts(): Promise<ThemeCounts[]>;

  // Library
  listFolders(themeId: string): Promise<Folder[]>;
  createFolder(themeId: string, parentId: string | null, name: string): Promise<Folder>;
  /** Rename a folder or change its description. */
  updateFolder(id: string, patch: PlacePatch): Promise<Folder>;
  /** Only empty folders can be deleted. */
  deleteFolder(id: string): Promise<void>;
  /**
   * Move a folder, with everything inside it, to the top of a theme (parentId null)
   * or into another folder. Throws InvalidMoveError when the target is the folder
   * itself or one of its own subfolders.
   */
  moveFolder(id: string, to: { themeId: string; parentId: string | null }): Promise<Folder>;
  /**
   * Turn a folder into a new theme with the same name and description. Everything
   * inside it moves to the new theme's top level and its connections follow it.
   * Throws ThemeNameTakenError when a theme already has that name.
   */
  folderToTheme(id: string): Promise<Theme>;
  listDocs(themeId: string): Promise<Doc[]>;
  getDoc(id: string): Promise<Doc | null>;
  createDoc(input: NewDoc): Promise<Doc>;
  updateDoc(id: string, patch: DocPatch): Promise<Doc>;
  /** Keep a picture pasted into a file. `dataUrl` is an already-shrunk image data URL. */
  saveDocImage(docId: string, dataUrl: string): Promise<{ id: string }>;
  /** A picture stored with a file, or null. */
  getDocImage(id: string): Promise<{ docId: string; dataUrl: string } | null>;
  /** Move a file to the top of a theme (folderId null) or into a folder of that theme. */
  moveDoc(id: string, to: { themeId: string; folderId: string | null }): Promise<Doc>;
  deleteDoc(id: string): Promise<void>;
  /** Files the owner chose to show in the public Gallery, newest first, with their theme's name. */
  listSharedDocs(): Promise<SharedDoc[]>;

  // Connections
  listConnections(): Promise<Connection[]>;
  /** Returns the existing connection when the two are already connected (either way round). */
  createConnection(a: NodeRef, b: NodeRef): Promise<Connection>;
  deleteConnection(id: string): Promise<void>;

  // Journeys
  listJourneys(): Promise<Journey[]>;
  getJourney(id: string): Promise<Journey | null>;
  createJourney(title: string): Promise<Journey>;
  renameJourney(id: string, title: string): Promise<void>;
  /** Deletes the journey and every step in it. */
  deleteJourney(id: string): Promise<void>;
  /** Steps of one journey, or of all journeys when no id is given. */
  listSteps(journeyId?: string): Promise<JourneyStep[]>;
  /** A new step just before `leadsTo` (a step id, or null for the goal itself). */
  addStep(journeyId: string, leadsTo: string | null, title: string): Promise<JourneyStep>;
  updateStep(id: string, patch: { title?: string; done?: boolean }): Promise<void>;
  /** Removes one step; the steps that led to it now lead where it led. */
  deleteStep(id: string): Promise<void>;
  /** Lessons noted along one journey, newest first. */
  listJourneyNotes(journeyId: string): Promise<JourneyNote[]>;
  addJourneyNote(journeyId: string, stepId: string | null, body: string): Promise<JourneyNote>;
  deleteJourneyNote(id: string): Promise<void>;

  // Today
  getDay(day: DayKey): Promise<Day>;
  setDirection(day: DayKey, direction: string | null): Promise<Day>;
  setReflection(day: DayKey, reflection: string | null): Promise<Day>;
  createNote(input: NewNote): Promise<Note>;
  addAnnotation(noteId: string, day: DayKey, body: string): Promise<Annotation>;
  /** Notes captured on days in [from, to], newest first. */
  listNotes(range: { from: DayKey; to: DayKey }): Promise<NoteWithContext[]>;
  /** All captured notes in one theme, newest first. */
  listThemeNotes(themeId: string): Promise<NoteWithContext[]>;
  /** Most recent days before `before` that have a direction, reflection or notes. */
  listRecentDays(before: DayKey, limit: number): Promise<Day[]>;
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found.`);
    this.name = "NotFoundError";
  }
}

export class ThemeNameTakenError extends Error {
  constructor() {
    super("Another theme already has that name.");
    this.name = "ThemeNameTakenError";
  }
}

export class InvalidMoveError extends Error {
  constructor() {
    super("A folder can't move into itself or one of its own folders.");
    this.name = "InvalidMoveError";
  }
}

export class FolderNotEmptyError extends Error {
  constructor() {
    super("Only empty folders can be deleted.");
    this.name = "FolderNotEmptyError";
  }
}

/** Someone who can sign in. Each account has its own space (themes, files, days...). */
export interface Account {
  id: string;
  /** null only for the original space before its owner claimed it. */
  username: string | null;
  email: string | null;
  /** The space visitors see when they aren't signed in. At most one. */
  isShowcase: boolean;
  createdAt: string;
}

export interface NewAccount {
  username: string;
  passwordHash: string;
  email: string | null;
}

/** Accounts live outside any one space. */
export interface AccountStore {
  getAccount(id: string): Promise<Account | null>;
  /** The account and its password hash, by username (case-insensitive). */
  findByUsername(username: string): Promise<(Account & { passwordHash: string }) | null>;
  /** Throws UsernameTakenError when the name is in use. */
  createAccount(input: NewAccount): Promise<Account>;
  /** The showcase account, if there is one. */
  showcase(): Promise<Account | null>;
  /**
   * Give the unclaimed original space a username and password. Returns null when
   * there is nothing to claim. Throws UsernameTakenError when the name is in use.
   */
  claimShowcase(input: NewAccount): Promise<Account | null>;
}

export class UsernameTakenError extends Error {
  constructor() {
    super("That username is taken.");
    this.name = "UsernameTakenError";
  }
}
