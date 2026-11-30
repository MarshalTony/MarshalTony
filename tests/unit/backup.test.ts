import { describe, expect, it } from "vitest";
import { fileParts, fmtBytes } from "@/lib/backup";

describe("backup file parts", () => {
  it("packs files into parts under the limit, in a stable order", () => {
    const f = (id: string, bytes: number) => ({ id, bytes });
    const parts = fileParts([f("c", 2), f("a", 4), f("b", 5), f("d", 20)], 10);
    expect(parts.map((p) => p.map((x) => x.id))).toEqual([["a", "b"], ["c"], ["d"]]);
    expect(fileParts([], 10)).toEqual([]);
  });
  it("formats sizes", () => {
    expect(fmtBytes(34398)).toBe("34 KB");
    expect(fmtBytes(3_200_000)).toBe("3.2 MB");
  });
});
