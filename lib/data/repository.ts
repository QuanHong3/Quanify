import type {
  Annotation,
  Day,
  DayKey,
  Doc,
  DocKind,
  Folder,
  Note,
  NoteWithContext,
  Surface,
  Theme,
  ThemeCounts,
} from "@/lib/domain/types";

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
  /** The self theme behind the centre planet, created on first use. */
  selfTheme(): Promise<Theme>;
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
  listDocs(themeId: string): Promise<Doc[]>;
  getDoc(id: string): Promise<Doc | null>;
  createDoc(input: NewDoc): Promise<Doc>;
  updateDoc(id: string, patch: DocPatch): Promise<Doc>;
  deleteDoc(id: string): Promise<void>;
  /** Files the owner chose to show in the public Gallery, newest first, with their theme's name. */
  listSharedDocs(): Promise<SharedDoc[]>;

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

export class FolderNotEmptyError extends Error {
  constructor() {
    super("Only empty folders can be deleted.");
    this.name = "FolderNotEmptyError";
  }
}
