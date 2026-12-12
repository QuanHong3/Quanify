import "server-only";
import { currentAccountId } from "@/lib/auth/owner";
import { getAccounts, repositoryFor } from "./index";
import type { Repository } from "./repository";

/** An id no account has: a visitor with no showcase space sees an empty one. */
const NOBODY = "00000000-0000-0000-0000-000000000000";

/**
 * The space this request looks at: the signed-in account's own, or for a
 * visitor the showcase space (read-only; every action checks requireOwner).
 */
export async function getRepository(): Promise<Repository> {
  const me = await currentAccountId();
  if (me) return repositoryFor(me);
  const showcase = await getAccounts().showcase();
  return repositoryFor(showcase?.id ?? NOBODY);
}
