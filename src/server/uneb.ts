import "server-only";
import { prisma } from "@/lib/db";
import { classSubjectStatus } from "./class-subjects";
import { candidateProblems, classForLevel, type ExamLevel, type Problem } from "@/lib/uneb";

/**
 * Registration check: every active S4 (UCE) / S6 (UACE) student plus every candidate record of that exam and year,
 * with what still stands in the way of registering them on the UNEB portal.
 */
export async function registrationCheck(level: ExamLevel, year: number) {
  const cls = await prisma.schoolClass.findUnique({ where: { code: classForLevel(level) } });
  const academicYear = await prisma.academicYear.findFirst({ where: { isCurrent: true } });
  const records = await prisma.unebCandidate.findMany({ where: { examLevel: level, year, status: { not: "WITHDRAWN" } }, include: { subjects: { select: { subjectId: true } } } });
  const studentIds = new Set([...records.map((r) => r.studentId)]);
  const students = await prisma.student.findMany({
    where: { OR: [{ id: { in: [...studentIds] } }, ...(cls ? [{ classId: cls.id, status: "ACTIVE" as const }] : [])] },
    select: {
      id: true, firstName: true, lastName: true, otherNames: true, admissionNo: true, gender: true, dateOfBirth: true, linNumber: true, photoFileId: true,
      priorExamIndexNo: true, priorExamYear: true, unebIndexNo: true, status: true, classId: true,
      stream: { select: { name: true } }, schoolClass: { select: { code: true } },
      subjects: { where: { academicYearId: academicYear?.id ?? "-" }, select: { subjectId: true, subject: { select: { code: true, name: true, category: true } } } },
    },
    orderBy: [{ stream: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
  });
  const rules = cls ? await classSubjectStatus(prisma, cls.id) : null;
  const subjectNames = new Map((await prisma.subject.findMany({ select: { id: true, name: true } })).map((s) => [s.id, s.name]));
  const byRecord = new Map(records.map((r) => [r.studentId, r]));
  const indexCount = new Map<string, number>();
  for (const r of records) if (r.candidateNo) indexCount.set(r.candidateNo, (indexCount.get(r.candidateNo) ?? 0) + 1);

  const rows = students.map((s) => {
    const rec = byRecord.get(s.id) ?? null;
    const current = new Set(s.subjects.map((x) => x.subjectId));
    const compulsoryMissing = level === "UCE" && rules ? [...rules.status].filter(([id, st]) => st === "COMPULSORY" && !current.has(id)).map(([id]) => subjectNames.get(id) ?? id) : [];
    const notOffered = level === "UCE" && rules ? s.subjects.filter((x) => rules.status.get(x.subjectId) === "NOT_OFFERED").map((x) => x.subject.name) : [];
    const recSubjects = new Set(rec?.subjects.map((x) => x.subjectId) ?? []);
    const subjectsChanged = !!rec && (recSubjects.size !== current.size || [...current].some((id) => !recSubjects.has(id)));
    const problems: Problem[] = candidateProblems({
      level, linNumber: s.linNumber, dateOfBirth: s.dateOfBirth, hasPhoto: !!s.photoFileId, priorExamIndexNo: s.priorExamIndexNo, priorExamYear: s.priorExamYear,
      subjects: s.subjects.map((x) => x.subject), compulsoryMissing, notOffered, subjectsChanged,
      duplicateIndex: !!rec?.candidateNo && (indexCount.get(rec.candidateNo) ?? 0) > 1, hasRecord: !!rec,
    });
    if (s.status !== "ACTIVE") problems.unshift({ key: "inactive", label: `Student is no longer active (${s.status.toLowerCase()}) — withdraw the candidate record`, serious: true });
    return { ...s, record: rec, problems, subjectCount: s.subjects.length };
  });
  return { cls, rows };
}
