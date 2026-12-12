/**
 * Sign-in session. The cookie holds the account id, an expiry and an HMAC
 * signature over both, so the server can verify it without storage.
 * Uses Web Crypto so it runs in both middleware (edge) and Node.
 */

export const SESSION_COOKIE = "quanify_owner";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

export async function createSession(secret: string, accountId: string, now: number = Date.now()): Promise<string> {
  const expires = Math.floor(now / 1000) + SESSION_TTL_SECONDS;
  const payload = `a.${accountId}.${expires}`;
  return `${payload}.${await hmac(secret, payload)}`;
}

/** The signed-in account's id, or null when the token is missing, tampered with or expired. */
export async function verifySession(
  token: string | undefined,
  secret: string,
  now: number = Date.now(),
): Promise<string | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "a" || !parts[1]) return null;
  const expires = Number(parts[2]);
  if (!Number.isFinite(expires) || expires * 1000 < now) return null;
  const expected = await hmac(secret, `${parts[0]}.${parts[1]}.${parts[2]}`);
  return safeEqual(parts[3], expected) ? parts[1] : null;
}

export function sessionSecret(): string | null {
  return process.env.SESSION_SECRET || null;
}
