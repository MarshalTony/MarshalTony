import "server-only";
import { prisma } from "@/lib/db";
import { generateResults } from "./results";
import { marksApprovalRequired } from "./approval-setting";

export { marksApprovalRequired };

/**
 * When approval is not required, (re)generate an exam's results if marks were saved since the last
 * generation, so report cards always show what teachers entered. Returns true if it regenerated.
 */
export async function ensureFreshResults(examId: string): Promise<boolean> {
  if (await marksApprovalRequired()) return false;
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    select: { isComposite: true, resultsGeneratedAt: true, term: { select: { academicYearId: true } }, classes: { select: { classId: true } }, _count: { select: { subjects: true } } },
  });
  if (!exam || exam.isComposite || !exam.classes.length || !exam._count.subjects) return false;
  const last = await prisma.mark.aggregate({ where: { examId }, _max: { updatedAt: true } });
  const lastMark = last._max.updatedAt;
  if (!lastMark) return false;
  const gen = exam.resultsGeneratedAt;
  let stale = !gen || lastMark > gen;
  if (!stale && gen) {
    // Learners added, moved or changed (status, stream…) since the results were made must also appear on the cards
    // (bug 2026-12-07: results made before the students were imported listed only 3 learners).
    const inExam = { academicYearId: exam.term.academicYearId, classId: { in: exam.classes.map((c) => c.classId) } };
    const [newEnrol, changed] = await Promise.all([
      prisma.enrollment.findFirst({ where: { ...inExam, createdAt: { gt: gen } }, select: { id: true } }),
      prisma.student.findFirst({ where: { updatedAt: { gt: gen }, enrollments: { some: inExam } }, select: { id: true } }),
    ]);
    stale = !!(newEnrol || changed);
  }
  if (!stale) return false;
  await generateResults(examId);
  return true;
}
