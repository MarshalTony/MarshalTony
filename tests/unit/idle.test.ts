import { describe, expect, it } from "vitest";
import { secondsLeft, sessionIdle } from "@/lib/idle";

describe("automatic sign-out", () => {
  it("counts down from the last activity", () => {
    expect(secondsLeft(0, 0, 5)).toBe(300);
    expect(secondsLeft(0, 240_000, 5)).toBe(60);
    expect(secondsLeft(0, 300_000, 5)).toBe(0);
    expect(secondsLeft(0, 10_000_000, 0)).toBeNull();
  });
  it("server refuses sessions idle longer than the setting plus a minute's grace", () => {
    const t0 = new Date(2026, 0, 1, 8, 0, 0);
    const at = (ms: number) => new Date(t0.getTime() + ms);
    expect(sessionIdle(t0, at(5 * 60_000), 5)).toBe(false);
    expect(sessionIdle(t0, at(6 * 60_000), 5)).toBe(false);
    expect(sessionIdle(t0, at(6 * 60_000 + 1), 5)).toBe(true);
    expect(sessionIdle(t0, at(24 * 3600_000), 0)).toBe(false);
  });
});
