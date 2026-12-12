import { describe, expect, it } from "vitest";
import { SESSION_TTL_SECONDS, createSession, safeEqual, verifySession } from "@/lib/auth/session";

const secret = "test-secret";
const id = "8d1c2b9e-1111-4222-8333-444455556666";

describe("sign-in session", () => {
  it("accepts a token it issued and returns the account", async () => {
    const token = await createSession(secret, id);
    expect(await verifySession(token, secret)).toBe(id);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await createSession("other", id);
    expect(await verifySession(token, secret)).toBeNull();
  });

  it("rejects a token moved to another account", async () => {
    const [kind, , expires, sig] = (await createSession(secret, id)).split(".");
    expect(await verifySession(`${kind}.someone-else.${expires}.${sig}`, secret)).toBeNull();
  });

  it("rejects a tampered expiry", async () => {
    const [kind, who, , sig] = (await createSession(secret, id)).split(".");
    expect(await verifySession(`${kind}.${who}.9999999999.${sig}`, secret)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const issued = Date.now() - (SESSION_TTL_SECONDS + 10) * 1000;
    const token = await createSession(secret, id, issued);
    expect(await verifySession(token, secret)).toBeNull();
  });

  it("rejects missing, malformed and old-style tokens", async () => {
    expect(await verifySession(undefined, secret)).toBeNull();
    expect(await verifySession("nope", secret)).toBeNull();
    expect(await verifySession("owner.9999999999.abc", secret)).toBeNull();
  });

  it("compares strings safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
