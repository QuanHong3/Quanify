import "server-only";
import { getAccounts, repositoryFor } from "@/lib/data";

/** Name for the "See …'s universe" button: the showcase's centre planet. */
export async function showcaseName(): Promise<string | null> {
  const showcase = await getAccounts().showcase();
  if (!showcase) return null;
  const self = await repositoryFor(showcase.id).findSelfTheme();
  return self?.name ?? showcase.username ?? null;
}
