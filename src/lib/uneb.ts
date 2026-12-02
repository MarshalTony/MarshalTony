/** UNEB candidates: registration checks, grades and points, results analysis. Pure helpers — tested. */
import { aLevelProblems, type ALevelSubject } from "./alevel";

export type ExamLevel = "UCE" | "UACE";
export const classForLevel = (l: ExamLevel) => (l === "UCE" ? "S4" : "S6");
export const priorExamOf = (l: ExamLevel) => (l === "UCE" ? "PLE" : "UCE");

/** UCE grades as UNEB prints them: new curriculum A–E, old curriculum D1–F9. */
export const UCE_GRADES = ["A", "B", "C", "D", "E", "D1", "D2", "C3", "C4", "C5", "C6", "P7", "P8", "F9"] as const;
/** UACE principal grades and points. */
export const UACE_POINTS: Record<string, number> = { A: 6, B: 5, C: 4, D: 3, E: 2, O: 1, F: 0 };
/** Order for sorting / distributions (best first). */
export const GRADE_ORDER = ["A", "B", "C", "D", "E", "O", "F", "D1", "D2", "C3", "C4", "C5", "C6", "P7", "P8", "F9", "1", "2", "3", "4", "5", "6", "7", "8", "9", "X"];

/**
 * Cleans a typed / imported grade. Returns the grade as stored and its points (UACE only), or an error.
 * UCE: A–E or D1–F9. UACE principal: A, B, C, D, E, O, F. UACE subsidiary: O / F, or 1–9 / D1–F9 (1–6 = pass, 1 point).
 * "X" (absent) is allowed everywhere and earns nothing.
 */
export function normalizeGrade(level: ExamLevel, category: string, raw: string): { grade: string; points: number | null } | { error: string } {
  const g = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!g) return { error: "empty" };
  if (g === "X" || g === "ABS") return { grade: "X", points: level === "UACE" ? 0 : null };
  if (level === "UCE") return (UCE_GRADES as readonly string[]).includes(g) ? { grade: g, points: null } : { error: `“${raw}” is not a UCE grade (A–E or D1–F9)` };
  if (category === "SUBSIDIARY") {
    if (g === "O" || g === "F") return { grade: g, points: UACE_POINTS[g] };
    const n = Number(g.replace(/^[A-Z]/, ""));
    if (Number.isInteger(n) && n >= 1 && n <= 9) return { grade: String(n), points: n <= 6 ? 1 : 0 };
    return { error: `“${raw}” is not a subsidiary grade (O/F or 1–9)` };
  }
  return g in UACE_POINTS ? { grade: g, points: UACE_POINTS[g] } : { error: `“${raw}” is not a UACE grade (A, B, C, D, E, O, F)` };
}

/** UACE total points of a candidate (principals + subsidiaries); null until every subject has a grade. */
export function uaceTotal(entries: { category: string; grade: string | null }[]): number | null {
  if (!entries.length || entries.some((e) => !e.grade)) return null;
  let t = 0;
  for (const e of entries) {
    const r = normalizeGrade("UACE", e.category, e.grade!);
    if ("error" in r) return null;
    t += r.points ?? 0;
  }
  return t;
}

export type CandidateCheck = {
  level: ExamLevel; linNumber: string | null; dateOfBirth: Date | null; hasPhoto: boolean; priorExamIndexNo: string | null; priorExamYear: number | null;
  subjects: ALevelSubject[]; compulsoryMissing: string[]; notOffered: string[]; subjectsChanged: boolean; duplicateIndex: boolean; hasRecord: boolean;
};
export type Problem = { key: string; label: string; serious: boolean };

/** What still stands in the way of registering this candidate on the UNEB portal (empty = ready). */
export function candidateProblems(c: CandidateCheck): Problem[] {
  const p: Problem[] = [];
  const prior = priorExamOf(c.level);
  if (!c.hasRecord) p.push({ key: "record", label: "No candidate record yet", serious: true });
  if (!c.linNumber) p.push({ key: "lin", label: "No LIN", serious: true });
  if (!c.dateOfBirth) p.push({ key: "dob", label: "No date of birth", serious: true });
  if (!c.hasPhoto) p.push({ key: "photo", label: "No passport photo", serious: true });
  if (!c.priorExamIndexNo) p.push({ key: "prior", label: `No ${prior} index number`, serious: true });
  else if (!c.priorExamYear) p.push({ key: "priorYear", label: `No year of ${prior}`, serious: false });
  if (c.level === "UCE") {
    for (const s of c.compulsoryMissing) p.push({ key: `missing:${s}`, label: `Missing compulsory subject: ${s}`, serious: true });
    for (const s of c.notOffered) p.push({ key: `notOffered:${s}`, label: `${s} is not offered in S4`, serious: true });
    if (c.subjects.length < 8 || c.subjects.length > 10) p.push({ key: "count", label: `${c.subjects.length} subjects — UCE candidates usually take 8–10`, serious: false });
  } else {
    for (const msg of aLevelProblems(c.subjects, { complete: true })) p.push({ key: `alevel:${msg}`, label: `Subjects: ${msg}`, serious: true });
  }
  if (c.subjectsChanged) p.push({ key: "changed", label: "Subjects changed since the candidate record was made", serious: false });
  if (c.duplicateIndex) p.push({ key: "dupIndex", label: "Same UNEB index number as another candidate", serious: true });
  return p;
}

/** Grade counts per subject: { subject → { grade → n } } plus candidates with a grade. */
export function gradeDistribution(entries: { subject: string; grade: string | null }[]) {
  const out = new Map<string, { total: number; counts: Record<string, number> }>();
  for (const e of entries) {
    if (!e.grade) continue;
    const r = out.get(e.subject) ?? { total: 0, counts: {} };
    r.total++; r.counts[e.grade] = (r.counts[e.grade] ?? 0) + 1;
    out.set(e.subject, r);
  }
  return out;
}

/** Share of grades that are "good": UCE A–C or D1–C6 (credit and above); UACE principal A–E (pass), subsidiary O / 1–6. */
export function isGoodGrade(level: ExamLevel, category: string, grade: string): boolean {
  if (grade === "X") return false;
  if (level === "UCE") return ["A", "B", "C", "D1", "D2", "C3", "C4", "C5", "C6"].includes(grade);
  if (category === "SUBSIDIARY") return grade === "O" || (Number(grade) >= 1 && Number(grade) <= 6);
  return ["A", "B", "C", "D", "E"].includes(grade);
}

export const sortGrades = (gs: string[]) => [...gs].sort((a, b) => GRADE_ORDER.indexOf(a) - GRADE_ORDER.indexOf(b));

export type AnalysisCandidate = { id: string; name: string; result: string | null; totalPoints: number | null; entries: { subject: string; category: string; grade: string | null }[] };

/** Grade as a number for ranking (lower is better): A/D1 = 1 … F9 = 9; UACE principal A = 1 … F = 7; X = 10. */
export function gradeRank(grade: string): number {
  const i = ["A", "B", "C", "D", "E", "O", "F"].indexOf(grade);
  if (i >= 0) return i + 1;
  const n = Number(grade.replace(/^[A-Z]/, ""));
  return Number.isFinite(n) && n >= 1 && n <= 9 ? n : 10;
}

/** Results analysis for one exam and year. */
export function unebAnalysis(level: ExamLevel, cands: AnalysisCandidate[]) {
  const withResults = cands.filter((c) => c.entries.length && c.entries.some((e) => e.grade));
  const entries = withResults.flatMap((c) => c.entries.filter((e) => e.grade).map((e) => ({ ...e, grade: e.grade! })));
  const subjects = [...new Set(entries.map((e) => e.subject))];
  const bySubject = subjects.map((s) => {
    const es = entries.filter((e) => e.subject === s);
    const counts: Record<string, number> = {};
    for (const e of es) counts[e.grade] = (counts[e.grade] ?? 0) + 1;
    const good = es.filter((e) => isGoodGrade(level, e.category, e.grade)).length;
    const pts = level === "UACE" ? es.map((e) => normalizeGrade(level, e.category, e.grade)).filter((r): r is { grade: string; points: number } => !("error" in r) && r.points != null).map((r) => r.points) : [];
    return { subject: s, category: es[0]?.category ?? "", total: es.length, counts, good, goodPct: es.length ? Math.round((good / es.length) * 100) : 0, meanPoints: pts.length ? Math.round((pts.reduce((a, b) => a + b, 0) / pts.length) * 100) / 100 : null };
  }).sort((a, b) => b.goodPct - a.goodPct || a.subject.localeCompare(b.subject));
  const principalPasses = (c: AnalysisCandidate) => c.entries.filter((e) => e.category === "PRINCIPAL" && e.grade && ["A", "B", "C", "D", "E"].includes(e.grade)).length;
  const avgRank = (c: AnalysisCandidate) => { const g = c.entries.filter((e) => e.grade).map((e) => gradeRank(e.grade!)); return g.length ? g.reduce((a, b) => a + b, 0) / g.length : 99; };
  const ranked = [...withResults].sort((a, b) => level === "UACE"
    ? (b.totalPoints ?? -1) - (a.totalPoints ?? -1) || avgRank(a) - avgRank(b)
    : avgRank(a) - avgRank(b) || a.name.localeCompare(b.name));
  const resultCounts: Record<string, number> = {};
  for (const c of withResults) if (c.result) resultCounts[c.result] = (resultCounts[c.result] ?? 0) + 1;
  const points = withResults.map((c) => c.totalPoints).filter((p): p is number => p != null);
  const goodAll = entries.filter((e) => isGoodGrade(level, e.category, e.grade)).length;
  return {
    candidates: cands.length, withResults: withResults.length, bySubject, ranked, resultCounts,
    goodPct: entries.length ? Math.round((goodAll / entries.length) * 100) : null,
    avgPoints: points.length ? Math.round((points.reduce((a, b) => a + b, 0) / points.length) * 10) / 10 : null,
    maxPoints: points.length ? Math.max(...points) : null,
    twoPrincipals: level === "UACE" ? withResults.filter((c) => principalPasses(c) >= 2).length : null,
    principalPasses, avgRank,
  };
}
