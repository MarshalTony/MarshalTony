/**
 * "Considered" exam sets (Examinations → Exam sets): for a term and class the school switches on which sets
 * (B.O.T, M.T, E.O.T…) count on the term report; with two or more the report averages them.
 */
export type SetExam = { id: string; typeId: string; order: number; createdAt: Date };

/**
 * The exams whose scores make up the report for `printed`, in order.
 * - Sets switched on for the class (`considered` not null and not empty) and the printed exam is one of them →
 *   the switched-on sets of the term up to and including the printed one (printing B.O.T mid-term shows B.O.T only).
 * - Printed exam's set not switched on → that exam alone.
 * - Nothing switched on → `fallback`: "printed" (S1–S4 default: the exam alone) or "upTo" (S5–S6 default: every exam
 *   of the term up to the printed one).
 */
export function pickSets(printed: SetExam, termExams: SetExam[], considered: Set<string> | null, fallback: "printed" | "upTo"): SetExam[] {
  const sorted = [...termExams].sort((a, b) => a.order - b.order || a.createdAt.getTime() - b.createdAt.getTime());
  const upTo = sorted.filter((e) => e.id === printed.id || e.order < printed.order || (e.order === printed.order && e.createdAt <= printed.createdAt));
  if (!considered || considered.size === 0) return fallback === "upTo" ? upTo : [printed];
  if (!considered.has(printed.typeId)) return [printed];
  return upTo.filter((e) => e.id === printed.id || considered.has(e.typeId));
}

/** One set's result for a subject: a percentage, "ABS"/missing (counts 0), "EX" (left out), or "NA" (subject not in that exam). */
export type SetPart = number | "ABS" | "EX" | "NA" | null;

/**
 * Average percentage of the sets that count for a subject (missing or absent = 0, exempted / not set = left out),
 * one decimal; null when no set counts or nothing at all was entered.
 */
export function averageSets(parts: SetPart[]): number | null {
  const counted = parts.filter((p) => p !== "EX" && p !== "NA");
  if (!counted.length || counted.every((p) => p === null)) return null;
  const sum = counted.reduce<number>((a, p) => a + (typeof p === "number" ? p : 0), 0);
  return Math.round((sum / counted.length) * 10) / 10;
}

/** Percentage → out of 80 (as printed on the S1–S4 card), or blank. */
export const to80 = (pct: number | "ABS" | "EX" | "NA" | null): number | string => (typeof pct === "number" ? Math.round((pct / 100) * 80) : pct === "ABS" ? "ABS" : pct === "EX" ? "EX" : "");
