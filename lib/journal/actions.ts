"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isOwner } from "@/lib/auth/owner";
import { getRepository } from "@/lib/data/space";
import { isDayKey, todayKey } from "@/lib/domain/day";
import { JOURNAL_FOLDER, findJournalFolder, journalTitle } from "./journal";

/** Open a day's journal page (today's by default), making it the first time. */
export async function openJournal(form: FormData): Promise<void> {
  if (!(await isOwner())) redirect("/unlock");
  const today = todayKey();
  const asked = String(form.get("day") ?? "");
  const day = isDayKey(asked) && asked <= today ? asked : today;
  const repo = await getRepository();
  const self = await repo.findSelfTheme();
  if (!self) redirect("/map");
  const folder = (await findJournalFolder(repo, self)) ?? (await repo.createFolder(self.id, null, JOURNAL_FOLDER));
  const title = journalTitle(day);
  const existing = (await repo.listDocs(self.id)).find((d) => d.folderId === folder.id && d.title === title);
  const page = existing ?? (await repo.createDoc({ themeId: self.id, folderId: folder.id, title, kind: "note" }));
  if (!existing) revalidatePath("/", "layout");
  redirect(`/doc/${page.id}`);
}
