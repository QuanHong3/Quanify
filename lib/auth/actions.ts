"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSession, safeEqual, sessionSecret } from "./session";

export interface UnlockState {
  error: string | null;
}

/** Only allow redirects back into this site. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function unlock(_prev: UnlockState, formData: FormData): Promise<UnlockState> {
  const password = process.env.OWNER_PASSWORD;
  const secret = sessionSecret();
  if (!password || !secret) {
    return { error: "The owner password isn't set up on the server yet. Add OWNER_PASSWORD and SESSION_SECRET." };
  }

  const attempt = formData.get("password");
  if (typeof attempt !== "string" || !safeEqual(attempt, password)) {
    // Slow down guessing a little.
    await new Promise((r) => setTimeout(r, 600));
    return { error: "That password didn't match." };
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSession(secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  redirect(safeNext(formData.get("next")));
}

export async function lock(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/unlock");
}
