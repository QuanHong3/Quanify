"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isOwner } from "@/lib/auth/owner";
import { getRepository } from "@/lib/data/space";
import { isDayKey, todayKey } from "@/lib/domain/day";
import { ensureJournalPage } from "./journal";

const pickDay = (asked: unknown) => {
  const today = todayKey();
  const s = String(asked ?? "");
  return isDayKey(s) && s <= today ? s : today;
};

/** Open a day's journal page (today's by default), making it the first time. */
export async function openJournal(form: FormData): Promise<void> {
  if (!(await isOwner())) redirect("/unlock");
  const day = pickDay(form.get("day"));
  if (day === todayKey()) redirect("/#journal");
  const page = await ensureJournalPage(await getRepository(), day);
  if (!page) redirect("/map");
  revalidatePath("/", "layout");
  redirect(`/doc/${page.id}`);
}

/** Today's page is made the moment something is first written in it. Returns its id. */
export async function startJournal(day: string): Promise<{ id: string } | { error: string }> {
  if (!(await isOwner())) return { error: "Only the owner can write here." };
  try {
    const page = await ensureJournalPage(await getRepository(), pickDay(day));
    if (!page) return { error: "Name your centre planet first." };
    return { id: page.id };
  } catch {
    return { error: "Today’s page couldn't be started. Try again." };
  }
}
