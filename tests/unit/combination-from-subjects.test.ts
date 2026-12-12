import { describe, expect, it } from "vitest";
import { combinationFor, freeCode, letterOf, resolveCombination, type ComboSubject } from "@/lib/combination-from-subjects";

const S = (code: string, name: string, category = "PRINCIPAL"): ComboSubject => ({ id: code, code, name, category });
const subjects = [
  S("A-PHY", "Physics"), S("A-CHE", "Chemistry"), S("A-BIO", "Biology"), S("A-AGR", "Agriculture"), S("A-MTC", "Mathematics"),
  S("A-HIS", "History"), S("A-ECO", "Economics"), S("A-LIT", "Literature in English"), S("A-DIV", "Divinity"), S("A-ENT", "Entrepreneurship"),
  S("A-GEO", "Geography"), S("A-ART", "Fine Art"), S("R.R", "Runyankole-Rukiga"),
  S("GP", "General Paper", "SUBSIDIARY"), S("S-ICT", "Subsidiary ICT", "SUBSIDIARY"), S("S-MTC", "Subsidiary Mathematics", "SUBSIDIARY"),
];
const pick = (...codes: string[]) => subjects.filter((s) => codes.includes(s.code));

describe("combination from subjects", () => {
  it("the owner's example: Literature, Entrepreneurship, Geography + Sub-ICT → LEG/ICT, Arts", () => {
    const c = combinationFor(pick("A-ENT", "A-GEO", "A-LIT", "GP", "S-ICT"))!;
    expect(c.code).toBe("LEG/ICT");
    expect(c.category).toBe("ARTS");
    expect(c.name).toBe("Literature in English, Entrepreneurship, Geography + Subsidiary ICT");
  });

  it("usual codes and categories", () => {
    expect(combinationFor(pick("A-MTC", "A-PHY", "A-CHE", "GP", "S-ICT"))!.code).toBe("PCM/ICT");
    expect(combinationFor(pick("A-GEO", "A-ECO", "A-HIS", "GP", "S-MTC"))).toMatchObject({ code: "HEG/MTC", category: "ARTS" });
    expect(combinationFor(pick("A-ECO", "A-MTC", "A-GEO", "S-ICT"))).toMatchObject({ code: "MEG/ICT", category: "ARTS" });
    expect(combinationFor(pick("A-BIO", "A-ECO", "A-GEO", "GP", "S-MTC"))!.category).toBe("SCIENCES");
    expect(combinationFor(pick("A-DIV", "A-ENT", "A-ART", "GP", "S-ICT"))!.code).toBe("DEA/ICT");
    expect(letterOf(S("R.R", "Runyankole-Rukiga"))).toBe("R");
  });

  it("is not complete without 3 principals and one of Sub-Maths / Sub-ICT", () => {
    expect(combinationFor(pick("A-LIT", "A-ENT", "GP", "S-ICT"))).toBeNull();
    expect(combinationFor(pick("A-LIT", "A-ENT", "A-GEO", "GP"))).toBeNull();
    expect(combinationFor(pick("A-LIT", "A-ENT", "A-GEO", "A-HIS", "GP", "S-ICT"))).toBeNull();
  });

  it("matches an existing combination with the same subjects, whatever its code", () => {
    const combos = [
      { id: "c1", code: "BCA", category: "SCIENCES", subjectIds: ["A-AGR", "A-BIO", "A-CHE", "GP", "S-MTC"] },
      { id: "c2", code: "LEG", category: "ARTS", subjectIds: ["A-ECO", "A-GEO", "A-LIT", "GP", "S-MTC"] },
    ];
    // same subjects (with or without General Paper) → the existing BCA
    expect(resolveCombination(["A-BIO", "A-CHE", "A-AGR", "S-MTC"], combos, subjects)).toMatchObject({ kind: "existing", combo: { code: "BCA" }, category: "SCIENCES" });
    // Entrepreneurship instead of Economics → not LEG: a new LEG/ICT
    expect(resolveCombination(["A-LIT", "A-ENT", "A-GEO", "GP", "S-ICT"], combos, subjects)).toMatchObject({ kind: "new", derived: { code: "LEG/ICT" } });
    // BCA subjects with Sub-ICT instead of Sub-Maths → a new BCA/ICT (the school's letters for those principals are kept)
    expect(resolveCombination(["A-BIO", "A-CHE", "A-AGR", "GP", "S-ICT"], combos, subjects)).toMatchObject({ kind: "new", derived: { code: "BCA/ICT", category: "SCIENCES" } });
    // LEG (Literature, Economics, Geography) with Sub-ICT → LEG/ICT is free, so it is used; then Entrepreneurship's LEG/ICT becomes LEG/ICT-2
    expect(resolveCombination(["A-LIT", "A-ECO", "A-GEO", "S-ICT"], combos, subjects)).toMatchObject({ kind: "new", derived: { code: "LEG/ICT" } });
    const more = [...combos, { id: "c3", code: "LEG/ICT", category: "ARTS", subjectIds: ["A-ECO", "A-GEO", "A-LIT", "GP", "S-ICT"] }];
    expect(resolveCombination(["A-LIT", "A-ENT", "A-GEO", "GP", "S-ICT"], more, subjects)).toMatchObject({ kind: "new", derived: { code: "LEG/ICT-2" } });
    expect(resolveCombination(["A-BIO", "GP"], combos, subjects)).toEqual({ kind: "incomplete" });
  });

  it("never reuses a code that another combination already has", () => {
    expect(freeCode("LEG/ICT", ["BCA", "leg/ict"])).toBe("LEG/ICT-2");
    expect(freeCode("LEG/ICT", ["LEG/ICT", "LEG/ICT-2"])).toBe("LEG/ICT-3");
    expect(freeCode("HEG/MTC", ["HEG"])).toBe("HEG/MTC");
  });
});
