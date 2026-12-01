import { describe, expect, it } from "vitest";
import { isToken, newToken, shortCode, verifyUrl } from "@/lib/report-verify";

describe("report card verification tokens", () => {
  it("are random, URL-safe and long enough not to be guessed", () => {
    const a = newToken(), b = newToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(isToken(a)).toBe(true);
    expect(isToken("abc")).toBe(false);
    expect(isToken("../../etc/passwd-xxxxxxxxxxxxxxx")).toBe(false);
  });
  it("build the link and short code", () => {
    expect(verifyUrl("https://school.example/", "TOKEN123")).toBe("https://school.example/verify/TOKEN123");
    expect(shortCode("abcdefghijk")).toBe("ABCDEFGH");
  });
});
