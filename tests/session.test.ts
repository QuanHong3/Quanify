import { describe, expect, it } from "vitest";
import { SESSION_TTL_SECONDS, createSession, safeEqual, verifySession } from "@/lib/auth/session";

const secret = "test-secret";

describe("owner session", () => {
  it("accepts a token it issued", async () => {
    const token = await createSession(secret);
    expect(await verifySession(token, secret)).toBe(true);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await createSession("other");
    expect(await verifySession(token, secret)).toBe(false);
  });

  it("rejects a tampered expiry", async () => {
    const [kind, , sig] = (await createSession(secret)).split(".");
    expect(await verifySession(`${kind}.9999999999.${sig}`, secret)).toBe(false);
  });

  it("rejects an expired token", async () => {
    const issued = Date.now() - (SESSION_TTL_SECONDS + 10) * 1000;
    const token = await createSession(secret, issued);
    expect(await verifySession(token, secret)).toBe(false);
  });

  it("rejects missing or malformed tokens", async () => {
    expect(await verifySession(undefined, secret)).toBe(false);
    expect(await verifySession("nope", secret)).toBe(false);
  });

  it("compares strings safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
