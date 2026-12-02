import { describe, expect, it } from "vitest";
import { candidateProblems, gradeDistribution, isGoodGrade, normalizeGrade, sortGrades, uaceTotal, unebAnalysis, type CandidateCheck } from "@/lib/uneb";

describe("UNEB grades", () => {
  it("UCE accepts A–E and D1–F9", () => {
    expect(normalizeGrade("UCE", "COMPULSORY", " b ")).toEqual({ grade: "B", points: null });
    expect(normalizeGrade("UCE", "COMPULSORY", "c3")).toEqual({ grade: "C3", points: null });
    expect("error" in normalizeGrade("UCE", "COMPULSORY", "G")).toBe(true);
    expect(normalizeGrade("UCE", "COMPULSORY", "abs")).toEqual({ grade: "X", points: null });
  });
  it("UACE principal points and subsidiaries", () => {
    expect(normalizeGrade("UACE", "PRINCIPAL", "a")).toEqual({ grade: "A", points: 6 });
    expect(normalizeGrade("UACE", "PRINCIPAL", "O")).toEqual({ grade: "O", points: 1 });
    expect(normalizeGrade("UACE", "SUBSIDIARY", "C6")).toEqual({ grade: "6", points: 1 });
    expect(normalizeGrade("UACE", "SUBSIDIARY", "7")).toEqual({ grade: "7", points: 0 });
    expect(normalizeGrade("UACE", "SUBSIDIARY", "o")).toEqual({ grade: "O", points: 1 });
    expect("error" in normalizeGrade("UACE", "PRINCIPAL", "D1")).toBe(true);
  });
  it("UACE total = principals + subsidiaries, only when complete", () => {
    const e = [{ category: "PRINCIPAL", grade: "A" }, { category: "PRINCIPAL", grade: "B" }, { category: "PRINCIPAL", grade: "C" }, { category: "SUBSIDIARY", grade: "O" }, { category: "SUBSIDIARY", grade: "4" }];
    expect(uaceTotal(e)).toBe(6 + 5 + 4 + 1 + 1);
    expect(uaceTotal([...e.slice(0, 4), { category: "SUBSIDIARY", grade: null }])).toBeNull();
  });
  it("distribution, good grades and order", () => {
    const d = gradeDistribution([{ subject: "MTC", grade: "A" }, { subject: "MTC", grade: "A" }, { subject: "MTC", grade: "C" }, { subject: "ENG", grade: null }]);
    expect(d.get("MTC")).toEqual({ total: 3, counts: { A: 2, C: 1 } });
    expect(d.has("ENG")).toBe(false);
    expect(isGoodGrade("UCE", "", "C6")).toBe(true);
    expect(isGoodGrade("UCE", "", "P7")).toBe(false);
    expect(isGoodGrade("UACE", "PRINCIPAL", "O")).toBe(false);
    expect(sortGrades(["C", "A", "F9", "D1"])).toEqual(["A", "C", "D1", "F9"]);
  });
});

describe("UNEB registration check", () => {
  const base: CandidateCheck = { level: "UCE", linNumber: "U1", dateOfBirth: new Date("2010-01-01"), hasPhoto: true, priorExamIndexNo: "001/023", priorExamYear: 2022, subjects: Array.from({ length: 9 }, (_, i) => ({ code: `S${i}`, name: `S${i}`, category: "COMPULSORY" })), compulsoryMissing: [], notOffered: [], subjectsChanged: false, duplicateIndex: false, hasRecord: true };
  it("a complete candidate has no problems", () => expect(candidateProblems(base)).toEqual([]));
  it("lists what is missing", () => {
    const keys = candidateProblems({ ...base, linNumber: null, hasPhoto: false, priorExamIndexNo: null, compulsoryMissing: ["English"], hasRecord: false }).map((p) => p.key);
    expect(keys).toEqual(["record", "lin", "photo", "prior", "missing:English"]);
  });
  it("UCE subject count is only a warning", () => {
    const p = candidateProblems({ ...base, subjects: base.subjects.slice(0, 6) });
    expect(p).toHaveLength(1);
    expect(p[0].serious).toBe(false);
  });
  it("UACE uses the A-Level subject rule", () => {
    const p = candidateProblems({ ...base, level: "UACE", subjects: [{ code: "MTC", name: "Maths", category: "PRINCIPAL" }] });
    expect(p.some((x) => x.key.startsWith("alevel:"))).toBe(true);
    expect(p[0].label).toMatch(/Subjects:/);
  });
});

describe("UNEB analysis", () => {
  it("UACE: points, 2 principal passes, ranking and subject %", () => {
    const P = "PRINCIPAL", S = "SUBSIDIARY";
    const a = unebAnalysis("UACE", [
      { id: "1", name: "Ann", result: null, totalPoints: 17, entries: [{ subject: "MTC", category: P, grade: "A" }, { subject: "PHY", category: P, grade: "B" }, { subject: "CHE", category: P, grade: "C" }, { subject: "GP", category: S, grade: "O" }, { subject: "SICT", category: S, grade: "F" }] },
      { id: "2", name: "Ben", result: null, totalPoints: 4, entries: [{ subject: "MTC", category: P, grade: "O" }, { subject: "PHY", category: P, grade: "F" }, { subject: "CHE", category: P, grade: "E" }, { subject: "GP", category: S, grade: "O" }, { subject: "SICT", category: S, grade: "F" }] },
      { id: "3", name: "Cy", result: null, totalPoints: null, entries: [{ subject: "MTC", category: P, grade: null }] },
    ]);
    expect(a.candidates).toBe(3);
    expect(a.withResults).toBe(2);
    expect(a.twoPrincipals).toBe(1);
    expect(a.ranked.map((c) => c.name)).toEqual(["Ann", "Ben"]);
    expect(a.avgPoints).toBe(10.5);
    const mtc = a.bySubject.find((s) => s.subject === "MTC")!;
    expect(mtc.counts).toEqual({ A: 1, O: 1 });
    expect(mtc.goodPct).toBe(50);
    expect(mtc.meanPoints).toBe(3.5);
  });
  it("UCE: result counts and ranking by grades", () => {
    const a = unebAnalysis("UCE", [
      { id: "1", name: "Dee", result: "Division 2", totalPoints: null, entries: [{ subject: "ENG", category: "C", grade: "C4" }, { subject: "MTC", category: "C", grade: "P7" }] },
      { id: "2", name: "Eve", result: "Division 1", totalPoints: null, entries: [{ subject: "ENG", category: "C", grade: "D1" }, { subject: "MTC", category: "C", grade: "D2" }] },
    ]);
    expect(a.resultCounts).toEqual({ "Division 2": 1, "Division 1": 1 });
    expect(a.ranked[0].name).toBe("Eve");
    expect(a.goodPct).toBe(75);
    expect(a.twoPrincipals).toBeNull();
  });
});
