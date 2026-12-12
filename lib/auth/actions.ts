"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAccounts, repositoryFor } from "@/lib/data";
import { UsernameTakenError } from "@/lib/data/repository";
import { checkPassword, hashPassword } from "./password";
import { requireOwner } from "./owner";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSession, safeEqual, sessionSecret } from "./session";

export interface AuthState {
  error: string | null;
}

const USERNAME = /^[a-zA-Z0-9_.-]{3,30}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

/** Only allow redirects back into this site. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

/** Slow down guessing and scripted sign-ups a little. */
const pause = () => new Promise((r) => setTimeout(r, 600));

async function startSession(accountId: string) {
  const secret = sessionSecret();
  if (!secret) throw new Error("SESSION_SECRET isn't set on the server.");
  (await cookies()).set(SESSION_COOKIE, await createSession(secret, accountId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** Check the fields shared by sign-up and claiming. Returns an error, or the cleaned values. */
function readNewAccount(form: FormData): { error: string } | { username: string; password: string; email: string | null } {
  const username = text(form, "username");
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const email = text(form, "email");
  if (!USERNAME.test(username)) {
    return { error: "Usernames are 3 to 30 letters, numbers, dots, dashes or underscores." };
  }
  if (password.length < MIN_PASSWORD) return { error: `Use a password of at least ${MIN_PASSWORD} characters.` };
  if (password !== form.get("confirm")) return { error: "The two passwords don't match." };
  if (email && !EMAIL.test(email)) return { error: "That email doesn't look right. Leave it empty if you'd rather not add one." };
  if (!email && form.get("no-email-ok") !== "on") {
    return { error: "Without an email, tick the box to confirm you understand a lost password can't be recovered." };
  }
  return { username, password, email: email || null };
}

export async function signIn(_prev: AuthState, form: FormData): Promise<AuthState> {
  const username = text(form, "username");
  const password = form.get("password");
  const account = username ? await getAccounts().findByUsername(username) : null;
  if (!account || typeof password !== "string" || !(await checkPassword(password, account.passwordHash))) {
    await pause();
    return { error: "That username and password don't match." };
  }
  await startSession(account.id);
  redirect(safeNext(form.get("next")));
}

export async function signUp(_prev: AuthState, form: FormData): Promise<AuthState> {
  // A field people never see; scripts that fill every box fill this one too.
  if (text(form, "website")) {
    await pause();
    return { error: "Something went wrong. Please try again." };
  }
  const input = readNewAccount(form);
  if ("error" in input) return input;
  let id: string;
  try {
    const account = await getAccounts().createAccount({
      username: input.username,
      passwordHash: await hashPassword(input.password),
      email: input.email,
    });
    id = account.id;
  } catch (err) {
    if (err instanceof UsernameTakenError) return { error: "That username is taken. Try another." };
    throw err;
  }
  await startSession(id);
  redirect("/map");
}

/**
 * The space from before accounts existed belongs to whoever knows the old
 * owner password. Claiming it gives that space a username and password.
 */
export async function claimSpace(_prev: AuthState, form: FormData): Promise<AuthState> {
  const ownerPassword = process.env.OWNER_PASSWORD;
  const attempt = form.get("owner-password");
  if (!ownerPassword || typeof attempt !== "string" || !safeEqual(attempt, ownerPassword)) {
    await pause();
    return { error: "That isn't the original owner password." };
  }
  const input = readNewAccount(form);
  if ("error" in input) return input;
  try {
    const account = await getAccounts().claimShowcase({
      username: input.username,
      passwordHash: await hashPassword(input.password),
      email: input.email,
    });
    if (!account) return { error: "This space has already been claimed. Sign in instead." };
    await startSession(account.id);
  } catch (err) {
    if (err instanceof UsernameTakenError) return { error: "That username is taken. Try another." };
    throw err;
  }
  redirect("/map");
}

/** First step after signing up: name the planet at the centre of your map. */
export async function nameCentre(_prev: AuthState, form: FormData): Promise<AuthState> {
  const me = await requireOwner();
  const name = text(form, "name");
  if (name.length < 1) return { error: "Give it a name first." };
  if (name.length > 40) return { error: "Keep it to 40 characters or fewer." };
  const repo = repositoryFor(me);
  const existing = await repo.findSelfTheme();
  if (existing) {
    await repo.updateTheme(existing.id, { name });
  } else {
    await repo.selfTheme(name);
  }
  // Back to the same map, where the name now appears under the centre.
  redirect("/map?named=1");
}

export async function lock(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/unlock");
}
