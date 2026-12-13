import type { Repository } from "@/lib/data/repository";
import type { DayKey, Doc, Folder, Theme } from "@/lib/domain/types";
import { longDate } from "@/lib/domain/format";

/**
 * The journal: one full page per day, written in the same editor as any file.
 * Pages live in a "Journal" folder under the centre planet (the self theme),
 * because a journal is writing about yourself. A page is found by its title,
 * the day's date, so renaming one simply detaches it from its day.
 */
export const JOURNAL_FOLDER = "Journal";

export const journalTitle = (day: DayKey) => `${longDate(day)} ${day.slice(0, 4)}`;

export async function findJournalFolder(repo: Repository, self: Theme): Promise<Folder | null> {
  const folders = await repo.listFolders(self.id);
  return folders.find((f) => f.parentId === null && f.name.toLowerCase() === JOURNAL_FOLDER.toLowerCase()) ?? null;
}

/** Journal pages by their title, so a day can look up its page with journalTitle(day). */
export async function journalPages(repo: Repository): Promise<Map<string, Doc>> {
  const self = await repo.findSelfTheme();
  if (!self) return new Map();
  const folder = await findJournalFolder(repo, self);
  if (!folder) return new Map();
  const docs = await repo.listDocs(self.id);
  return new Map(docs.filter((d) => d.folderId === folder.id).map((d) => [d.title, d]));
}
