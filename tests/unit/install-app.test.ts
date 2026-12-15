import { describe, expect, it } from "vitest";
import { installKind, snoozed } from "@/lib/install-app";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36";
const PC = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";

describe("Add to home screen", () => {
  it("iPhone and iPad get the Share steps; Android Chrome the one-tap install; other Android browsers the menu steps", () => {
    expect(installKind({ ua: IPHONE, standalone: false, hasPrompt: false, touch: true })).toBe("ios");
    expect(installKind({ ua: IPAD, standalone: false, hasPrompt: false, touch: true })).toBe("ios");
    expect(installKind({ ua: ANDROID, standalone: false, hasPrompt: true, touch: true })).toBe("prompt");
    expect(installKind({ ua: ANDROID, standalone: false, hasPrompt: false, touch: true })).toBe("android");
  });
  it("nothing when already on the home screen or on a computer", () => {
    expect(installKind({ ua: ANDROID, standalone: true, hasPrompt: true, touch: true })).toBe("none");
    expect(installKind({ ua: PC, standalone: false, hasPrompt: false, touch: false })).toBe("none");
    expect(installKind({ ua: IPAD, standalone: false, hasPrompt: false, touch: false })).toBe("none"); // a Mac
  });
  it("Not now lasts 30 days", () => {
    const day = 86_400_000;
    expect(snoozed(null, 0)).toBe(false);
    expect(snoozed(0, 29 * day)).toBe(true);
    expect(snoozed(0, 31 * day)).toBe(false);
  });
});
