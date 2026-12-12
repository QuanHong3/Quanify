import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./session";

/** The signed-in account's id, or null for a visitor. */
export async function currentAccountId(): Promise<string | null> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySession(token, secret);
}

/** Whether this request is signed in, and so looks at (and may change) its own space. */
export async function isOwner(): Promise<boolean> {
  return (await currentAccountId()) !== null;
}

export class NotOwnerError extends Error {
  constructor() {
    super("Only the owner can change this.");
  }
}

/**
 * Every server action calls this first. Some pages are public, and Next lets
 * anyone who can load a page post to its actions, so the page lock alone is
 * not enough. Actions then work in the signed-in account's own space only.
 */
export async function requireOwner(): Promise<string> {
  const id = await currentAccountId();
  if (!id) throw new NotOwnerError();
  return id;
}
