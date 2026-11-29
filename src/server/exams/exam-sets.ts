import "server-only";
import { prisma } from "@/lib/db";
import { averageSets, pickSets, type SetPart } from "@/lib/exam-sets";

/** For a term: class → exam types switched on (Examinations → Exam sets). Classes with nothing switched on are absent. */
export async function loadSetSwitches(termId: string): Promise<Map<string, Set<string>>> {
  const rows = await prisma.examSet.findMany({ where: { termId, considered: true } });
  const out = new Map<string, Set<string>>();
  for (const r of rows) out.set(r.classId, (out.get(r.classId) ?? new Set()).add(r.examTypeId));
  return out;
}

export type TermExam = { id: string; typeId: string; code: string; order: number; createdAt: Date; classIds: string[] };

/** The term's ordinary (not combined) exams with their classes. */
export async function termExams(termId: string): Promise<TermExam[]> {
  const exams = await prisma.exam.findMany({ where: { termId, isComposite: false }, include: { examType: true, classes: true } });
  return exams.map((e) => ({ id: e.id, typeId: e.examTypeId, code: e.examType.code, order: e.examType.order, createdAt: e.createdAt, classIds: e.classes.map((c) => c.classId) }));
}

/** The exams that make up the report of `printedId` for one class (see pickSets). */
export function setsForClass(printedId: string, all: TermExam[], classId: string, switches: Map<string, Set<string>>, fallback: "printed" | "upTo"): TermExam[] {
  const printed = all.find((e) => e.id === printedId)!;
  const mine = all.filter((e) => e.id === printedId || e.classIds.includes(classId));
  return pickSets(printed, mine, switches.get(classId) ?? null, fallback) as TermExam[];
}

/**
 * S1–S4 exam part of the report when several sets count: for each student and subject, each set's percentage
 * (from the marks: score ÷ the exam's maximum; ABS/missing = 0, EX left out, not set = left out) and their average.
 * Returns null for a class where only one set counts (the card then uses that exam's own results, as before).
 */
export async function oLevelSetScores(printedId: string, termId: string, students: { id: string; classId: string }[]) {
  const [switches, all] = await Promise.all([loadSetSwitches(termId), termExams(termId)]);
  const setsByClass = new Map<string, TermExam[]>();
  for (const classId of new Set(students.map((s) => s.classId))) {
    const sets = setsForClass(printedId, all, classId, switches, "printed");
    if (sets.length > 1) setsByClass.set(classId, sets);
  }
  if (!setsByClass.size) return { setsByClass, partsOf: () => null as null | { parts: SetPart[]; avg: number | null } };
  const examIds = [...new Set([...setsByClass.values()].flat().map((e) => e.id))];
  const studentIds = students.filter((s) => setsByClass.has(s.classId)).map((s) => s.id);
  const [marks, subjects] = await Promise.all([
    prisma.mark.findMany({ where: { examId: { in: examIds }, studentId: { in: studentIds }, paper: 1 } }),
    prisma.examSubject.findMany({ where: { examId: { in: examIds }, classId: { in: [...setsByClass.keys()] } } }),
  ]);
  const markOf = new Map(marks.map((m) => [`${m.examId}:${m.studentId}:${m.subjectId}`, m]));
  const maxOf = new Map(subjects.map((s) => [`${s.examId}:${s.classId}:${s.subjectId}`, Number(s.maxMarks)]));
  const partsOf = (studentId: string, classId: string, subjectId: string) => {
    const sets = setsByClass.get(classId);
    if (!sets) return null;
    const parts: SetPart[] = sets.map((e) => {
      const max = maxOf.get(`${e.id}:${classId}:${subjectId}`);
      if (!max) return "NA";
      const m = markOf.get(`${e.id}:${studentId}:${subjectId}`);
      if (!m) return null;
      if (m.status === "ABSENT") return "ABS";
      if (m.status === "EXEMPTED") return "EX";
      return m.score === null ? null : Math.round((Number(m.score) / max) * 1000) / 10;
    });
    return { parts, avg: averageSets(parts) };
  };
  return { setsByClass, partsOf };
}
