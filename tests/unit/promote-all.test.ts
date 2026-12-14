import { describe, expect, it } from "vitest";
import { defaultStream, nextYearSubjects, planPromotion, planSignature, type PlanClass } from "@/lib/promote-all";

const cls = (id: string, order: number, level: string, streams: PlanClass["streams"]): PlanClass => ({ id, code: id.toUpperCase(), name: `Senior ${order}`, order, level, streams });
const SCHOOL: PlanClass[] = [
  cls("s1", 1, "O_LEVEL", [{ id: "1a", name: "A" }, { id: "1b", name: "B" }]),
  cls("s2", 2, "O_LEVEL", [{ id: "2a", name: "A" }, { id: "2b", name: "B" }]),
  cls("s3", 3, "O_LEVEL", [{ id: "3a", name: "A" }]),
  cls("s4", 4, "O_LEVEL", [{ id: "4a", name: "A" }]),
  cls("s5", 5, "A_LEVEL", [{ id: "5art", name: "ARTS", combinationCategory: "ARTS" }, { id: "5sci", name: "SCIENCE", combinationCategory: "SCIENCES" }]),
  cls("s6", 6, "A_LEVEL", [{ id: "6a", name: "A" }, { id: "6b", name: "B" }]),
];
const st = (id: string, classId: string, streamId: string, category: string | null = null) => ({ id, classId, streamId, category });

describe("promote all classes", () => {
  it("moves each class up one, keeping the stream letter", () => {
    const p = planPromotion(SCHOOL, [st("x", "s1", "1a"), st("y", "s1", "1b"), st("z", "s2", "2b")]);
    expect(p.moves).toEqual([
      { studentId: "x", fromClassId: "s1", decision: "PROMOTE", toClassId: "s2", toStreamId: "2a" },
      { studentId: "y", fromClassId: "s1", decision: "PROMOTE", toClassId: "s2", toStreamId: "2b" },
      { studentId: "z", fromClassId: "s2", decision: "PROMOTE", toClassId: "s3", toStreamId: null },
    ]);
    expect(p.problems).toEqual(["Senior 3 has no stream that matches Senior 2 B: choose where its 1 student goes."]);
    const fixed = planPromotion(SCHOOL, [st("z", "s2", "2b")], { streamMap: { "2b": "3a" } });
    expect(fixed.problems).toEqual([]);
    expect(fixed.moves[0].toStreamId).toBe("3a");
  });

  it("S4 and S6 complete school; S4 can move on to S5 instead", () => {
    const students = [st("a", "s4", "4a"), st("b", "s6", "6a")];
    const p = planPromotion(SCHOOL, students);
    expect(p.moves.map((m) => m.decision)).toEqual(["COMPLETE", "COMPLETE"]);
    expect(p.classes.find((c) => c.classId === "s4")).toMatchObject({ action: "COMPLETE", levelEnd: true });
    expect(p.complete).toBe(2);
    const on = planPromotion(SCHOOL, students, { continueToNextLevel: true, streamMap: { "4a": "5art" } });
    expect(on.moves[0]).toMatchObject({ decision: "PROMOTE", toClassId: "s5", toStreamId: "5art" });
    expect(on.moves[1].decision).toBe("COMPLETE");
  });

  it("into A-Level the stream follows the combination when the next class's streams have a category", () => {
    const withCat = SCHOOL.map((c) => (c.id === "s6" ? { ...c, streams: [{ id: "6a", name: "A", combinationCategory: "SCIENCES" }, { id: "6b", name: "B", combinationCategory: "ARTS" }] } : c));
    const p = planPromotion(withCat, [st("a", "s5", "5art", "ARTS"), st("b", "s5", "5art", "SCIENCES"), st("c", "s5", "5sci", null)]);
    expect(p.moves.map((m) => m.toStreamId)).toEqual(["6b", "6a", "6a"]); // c: no combination → same category as the SCIENCE stream
    expect(p.problems).toEqual([]);
    // Live S6 streams A and B have no category: the office must choose.
    const none = planPromotion(SCHOOL, [st("a", "s5", "5art", "ARTS")]);
    expect(none.problems).toHaveLength(1);
    expect(none.classes[0].streams[0]).toMatchObject({ needStream: 1, toStreamId: null });
  });

  it("ignores an unknown or inactive stream choice and skips empty classes", () => {
    const school = SCHOOL.map((c) => (c.id === "s2" ? { ...c, streams: [...c.streams, { id: "2c", name: "C", isActive: false }] } : c));
    expect(defaultStream({ id: "1a", name: "a " }, school[1])).toBe("2a");
    const p = planPromotion(school, [st("x", "s1", "1a")], { streamMap: { "1a": "2c" } });
    expect(p.moves[0].toStreamId).toBe("2a");
    expect(p.classes.map((c) => c.classId)).toEqual(["s1"]);
  });

  it("signature does not depend on order", () => {
    const a = planPromotion(SCHOOL, [st("x", "s1", "1a"), st("y", "s1", "1b")]);
    const b = planPromotion(SCHOOL, [st("y", "s1", "1b"), st("x", "s1", "1a")]);
    expect(planSignature(a.moves)).toBe(planSignature(b.moves));
  });

  it("subjects: compulsory of the next class + chosen optional ones; A-Level keeps its own", () => {
    const from = new Map([["eng", "COMPULSORY"], ["kis", "COMPULSORY"], ["art", "OPTIONAL"], ["ict", "OPTIONAL"]]);
    const to = new Map([["eng", "COMPULSORY"], ["kis", "OPTIONAL"], ["art", "OPTIONAL"], ["ict", "NOT_OFFERED"]]);
    expect(nextYearSubjects("O_LEVEL", "O_LEVEL", ["eng", "kis", "art", "ict"], from, to, []).sort()).toEqual(["art", "eng"]);
    expect(nextYearSubjects("A_LEVEL", "A_LEVEL", ["p", "q", "p"], new Map(), new Map(), ["z"])).toEqual(["p", "q"]);
    expect(nextYearSubjects("O_LEVEL", "A_LEVEL", ["eng"], from, new Map(), ["gp"])).toEqual(["gp"]);
  });
});
