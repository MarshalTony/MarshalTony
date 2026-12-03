import { describe, expect, it } from "vitest";
import { fillMessage, waLink, waNumber } from "@/lib/whatsapp";

describe("click-to-WhatsApp", () => {
  it("normalises Ugandan numbers", () => {
    expect(waNumber("0772 123 456")).toBe("256772123456");
    expect(waNumber("+256 772-123-456")).toBe("256772123456");
    expect(waNumber("256772123456")).toBe("256772123456");
    expect(waNumber("772123456")).toBe("256772123456");
    expect(waNumber("00256772123456")).toBe("256772123456");
    expect(waNumber("12345")).toBeNull();
    expect(waNumber(null)).toBeNull();
  });
  it("builds wa.me links with the message", () => {
    expect(waLink("0772123456", "Hello & bye")).toBe("https://wa.me/256772123456?text=Hello%20%26%20bye");
    expect(waLink("0772123456")).toBe("https://wa.me/256772123456");
    expect(waLink("abc", "x")).toBeNull();
  });
  it("fills blanks, leaves unknown ones", () => {
    expect(fillMessage("Dear {parent}, {first} was absent. {other}", { parent: "Agnes", first: "Joan" })).toBe("Dear Agnes, Joan was absent. {other}");
  });
});
