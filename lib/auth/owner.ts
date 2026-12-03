import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./session";

/** Whether this request comes from the owner (a valid unlock cookie). */
export async function isOwner(): Promise<boolean> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return false;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySession(token, secret);
}

export class NotOwnerError extends Error {
  constructor() {
    super("Only the owner can change this.");
  }
}

/**
 * Every server action calls this first. Some pages are public, and Next lets
 * anyone who can load a page post to its actions, so the page lock alone is
 * not enough.
 */
export async function requireOwner(): Promise<void> {
  if (!(await isOwner())) throw new NotOwnerError();
}
