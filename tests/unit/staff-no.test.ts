import { describe, expect, it } from "vitest";
import { formatStaffNo, isNewStyleStaffNo, pickStaffNo, randomStaffDigits, staffNoYear } from "@/lib/staff-no";

describe("staff numbers", () => {
  it("formats like admission numbers", () => {
    expect(formatStaffNo(2026, 4821)).toBe("BOHS/ST/2026/4821");
    expect(isNewStyleStaffNo("BOHS/ST/2026/4821")).toBe(true);
    expect(isNewStyleStaffNo("12")).toBe(false);
    expect(isNewStyleStaffNo("BOHS-T-001")).toBe(false);
  });
  it("random digits are 4 digits and never start with 0", () => {
    expect(randomStaffDigits(() => 0)).toBe(1000);
    expect(randomStaffDigits(() => 0.99999)).toBe(9999);
  });
  it("avoids numbers already taken, and finds the last free one", () => {
    const taken = new Set([formatStaffNo(2026, 1000)]);
    expect(pickStaffNo(2026, taken, () => 0)).toBe("BOHS/ST/2026/1001");
    const all = new Set(Array.from({ length: 9000 }, (_, i) => formatStaffNo(2026, 1000 + i)));
    all.delete("BOHS/ST/2026/5555");
    expect(pickStaffNo(2026, all, () => 0)).toBe("BOHS/ST/2026/5555");
    all.add("BOHS/ST/2026/5555");
    expect(pickStaffNo(2026, all)).toBeNull();
  });
  it("year = year joined, else this year", () => {
    expect(staffNoYear(new Date("2019-02-01"), new Date("2026-12-01"))).toBe(2019);
    expect(staffNoYear(null, new Date("2026-12-01"))).toBe(2026);
  });
});
