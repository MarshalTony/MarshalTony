import { describe, expect, it } from "vitest";
import { autoRemark, seedOf, topicPhrase } from "@/lib/competency-remark";
import { DEFAULT_ACTIVITY_BANDS as B } from "@/lib/cbc";

const ch = (...p: [string, number | null][]) => p.map(([title, score]) => ({ title, score }));

describe("autoRemark", () => {
  it("is empty when nothing is scored", () => {
    expect(autoRemark(ch(["Cells", null]), B, "x")).toBeNull();
    expect(autoRemark([], B, "x")).toBeNull();
  });
  it("praises a high scorer and names the topic", () => {
    const r = autoRemark(ch(["Cells", 3], ["Classification", 2.8]), B, "s1:bio")!;
    expect(r).toMatch(/Cells/);
    expect(r).not.toMatch(/\{/);
  });
  it("names the strongest and weakest topic at the middle level", () => {
    for (const k of ["a", "b", "c", "d", "e", "f"]) {
      const r = autoRemark(ch(["Cells", 2.5], ["Classification", 1.2]), B, k)!;
      expect(r).toMatch(/Cells/);
      expect(r).toMatch(/Classification/);
    }
  });
  it("asks for support at the basic level, naming the weakest topic", () => {
    const r = autoRemark(ch(["Cells", 1], ["Insects", 0.5]), B, "z")!;
    expect(r).toMatch(/Insects/);
    expect(r).toMatch(/support|difficult|effort|practice/i);
  });
  it("is stable for the same learner and varies across learners", () => {
    const c = ch(["Drama", 2], ["Poetry", 2]);
    expect(autoRemark(c, B, "s1")).toBe(autoRemark(c, B, "s1"));
    const all = new Set(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"].map((k) => autoRemark(c, B, k)));
    expect(all.size).toBeGreaterThan(1);
  });
  it("shortens long and numbered titles", () => {
    expect(topicPhrase("1.3.2 The Five Kingdoms of Living Organisms")).toBe("The Five Kingdoms of Living Organisms");
    expect(topicPhrase("Ancient Art: Pre-historic Rock Art of Europe and Uganda").length).toBeLessThanOrEqual(40);
    expect(seedOf("a")).not.toBe(seedOf("b"));
  });
});
