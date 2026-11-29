import { describe, expect, it } from "vitest";
import { averageSets, pickSets, to80, type SetExam } from "@/lib/exam-sets";

const d = (n: number) => new Date(2026, 8, n);
const BOT: SetExam = { id: "bot", typeId: "tBOT", order: 1, createdAt: d(1) };
const MOT: SetExam = { id: "mot", typeId: "tMOT", order: 2, createdAt: d(2) };
const EOT: SetExam = { id: "eot", typeId: "tEOT", order: 3, createdAt: d(3) };
const all = [EOT, BOT, MOT];
const ids = (x: SetExam[]) => x.map((e) => e.id);

describe("exam sets", () => {
  it("uses the switched-on sets up to the printed exam", () => {
    const on = new Set(["tBOT", "tEOT"]);
    expect(ids(pickSets(EOT, all, on, "printed"))).toEqual(["bot", "eot"]);
    expect(ids(pickSets(BOT, all, on, "printed"))).toEqual(["bot"]);
    expect(ids(pickSets(MOT, all, on, "printed"))).toEqual(["mot"]); // M.T not switched on → alone
  });
  it("falls back to the old behaviour when nothing is switched on", () => {
    expect(ids(pickSets(EOT, all, null, "printed"))).toEqual(["eot"]);
    expect(ids(pickSets(EOT, all, new Set(), "upTo"))).toEqual(["bot", "mot", "eot"]);
    expect(ids(pickSets(MOT, all, null, "upTo"))).toEqual(["bot", "mot"]);
  });
  it("averages: missing/ABS = 0, EX and not-set left out", () => {
    expect(averageSets([60, 80])).toBe(70);
    expect(averageSets([60, "ABS"])).toBe(30);
    expect(averageSets([60, null])).toBe(30);
    expect(averageSets([60, "EX"])).toBe(60);
    expect(averageSets(["NA", 55])).toBe(55);
    expect(averageSets([null, null])).toBeNull();
    expect(averageSets(["EX"])).toBeNull();
    expect(averageSets([33.33, 66.67, 50])).toBe(50);
  });
  it("prints out of 80", () => {
    expect(to80(70)).toBe(56);
    expect(to80("ABS")).toBe("ABS");
    expect(to80(null)).toBe("");
  });
});
