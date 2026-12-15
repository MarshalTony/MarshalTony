/** Progressive (term) report: each subject's score in every exam of the term side by side. Pure helpers — tested. */
export type Band = { grade: string; minScore: number; maxScore: number; remark?: string };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Mean of the scores that exist (absent / not taken = left out); null when none. */
export function meanOf(xs: (number | null | undefined)[]): number | null {
  const v = xs.filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  return v.length ? round1(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

/** Change from the previous exam that has a score to the latest one (null when fewer than two scores). */
export function changeOf(series: (number | null | undefined)[]): number | null {
  const v = series.filter((x): x is number => typeof x === "number");
  return v.length >= 2 ? round1(v[v.length - 1] - v[v.length - 2]) : null;
}

/** Positions with ties (1, 2, 2, 4…), highest first; students without a value get none. */
export function positions(values: Map<string, number | null>): Map<string, number> {
  const ranked = [...values].filter((e): e is [string, number] => e[1] != null).sort((a, b) => b[1] - a[1]);
  const out = new Map<string, number>();
  ranked.forEach(([id, v], i) => out.set(id, i > 0 && ranked[i - 1][1] === v ? out.get(ranked[i - 1][0])! : i + 1));
  return out;
}

export function gradeFor(pct: number | null, bands: Band[]): Band | null {
  if (pct == null) return null;
  return bands.find((b) => pct >= b.minScore && pct <= b.maxScore + 0.999) ?? null;
}

/** "+5.0" / "−3.5" / "0" for the change column. */
export function fmtChange(c: number | null): string {
  if (c == null) return "";
  if (c === 0) return "0";
  return `${c > 0 ? "+" : "−"}${Math.abs(c).toFixed(1).replace(/\.0$/, "")}`;
}

export type ProgressiveSubject = { subjectId: string; name: string; scores: (number | null)[]; average: number | null; change: number | null; grade: string | null; remark: string | null };

/** One student's table: a row per subject with the score in each exam (in order), average, change and grade. */
export function progressiveRows(
  subjects: { id: string; name: string }[], examIds: string[], score: (examId: string, subjectId: string) => number | null, bands: Band[] | ((subjectId: string) => Band[]),
): ProgressiveSubject[] {
  return subjects.map((s) => {
    const scores = examIds.map((e) => score(e, s.id));
    const average = meanOf(scores);
    const g = gradeFor(average, typeof bands === "function" ? bands(s.id) : bands);
    return { subjectId: s.id, name: s.name, scores, average, change: changeOf(scores), grade: g?.grade ?? null, remark: g?.remark ?? null };
  }).filter((r) => r.scores.some((x) => x != null));
}
