import { describe, expect, it } from "vitest";
import { checkPassword, createSessionToken, verifySessionToken } from "@/lib/auth";

describe("shared password login", () => {
  it("accepts only the exact password", () => {
    expect(checkPassword("forever-us", "forever-us")).toBe(true);
    expect(checkPassword("forever-u", "forever-us")).toBe(false);
    expect(checkPassword("Forever-us", "forever-us")).toBe(false);
    expect(checkPassword("", "forever-us")).toBe(false);
  });
  it("refuses everyone when no password is configured", () => {
    expect(checkPassword("", undefined)).toBe(false);
    expect(checkPassword("anything", "")).toBe(false);
  });
  it("a session token is valid for the current password", () => {
    const tok = createSessionToken("pw1", "secret");
    expect(verifySessionToken(tok, "pw1", "secret")).toBe(true);
  });
  it("changing the password (rotation in Vercel) signs everyone out", () => {
    const tok = createSessionToken("pw1", "secret");
    expect(verifySessionToken(tok, "pw2", "secret")).toBe(false);
  });
  it("changing the session secret also signs everyone out", () => {
    expect(verifySessionToken(createSessionToken("pw1", "a"), "pw1", "b")).toBe(false);
  });
  it("expired or tampered tokens are rejected", () => {
    const now = Date.now();
    const tok = createSessionToken("pw1", "s", now);
    expect(verifySessionToken(tok, "pw1", "s", now + 31 * 86_400_000)).toBe(false);
    const [exp, sig] = tok.split(".");
    expect(verifySessionToken(`${Number(exp) + 1000}.${sig}`, "pw1", "s", now)).toBe(false);
    expect(verifySessionToken("garbage", "pw1", "s")).toBe(false);
    expect(verifySessionToken(undefined, "pw1", "s")).toBe(false);
  });
});
