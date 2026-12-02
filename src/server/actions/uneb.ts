"use server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { action, zs, UserError } from "../action";
import { audit } from "../audit";
import { unebLevelField, unebResultsField } from "../schemas";
import { normalizeGrade, uaceTotal } from "@/lib/uneb";

/** Makes every candidate record's subjects the same as the student's current subjects (subjects that already have a UNEB grade are kept). */
export const syncCandidateSubjects = action(
  { permission: "uneb.manage", revalidate: "/uneb", schema: z.object({ examLevel: unebLevelField, year: zs.int(), candidateId: zs.optId() }) },
  async ({ examLevel, year, candidateId }, user) => {
    const academicYear = await prisma.academicYear.findFirst({ where: { isCurrent: true } });
    const recs = await prisma.unebCandidate.findMany({
      where: { examLevel, year, status: { not: "WITHDRAWN" }, ...(candidateId ? { id: candidateId } : {}) },
      include: { subjects: true, student: { select: { subjects: { where: { academicYearId: academicYear?.id ?? "-" }, select: { subjectId: true } } } } },
    });
    let changed = 0;
    await prisma.$transaction(async (tx) => {
      for (const r of recs) {
        const want = new Set(r.student.subjects.map((x) => x.subjectId));
        const have = new Set(r.subjects.map((x) => x.subjectId));
        const remove = r.subjects.filter((e) => !want.has(e.subjectId) && !e.grade).map((e) => e.id);
        const add = [...want].filter((id) => !have.has(id));
        if (!remove.length && !add.length) continue;
        if (remove.length) await tx.unebSubjectEntry.deleteMany({ where: { id: { in: remove } } });
        if (add.length) await tx.unebSubjectEntry.createMany({ data: add.map((subjectId) => ({ candidateId: r.id, subjectId })) });
        changed++;
      }
      await audit(user.id, "UNEB_SYNC_SUBJECTS", "UnebCandidate", candidateId ?? null, { examLevel, year, changed }, tx);
    }, { timeout: 30_000 });
    return { ok: true, message: changed ? `Subjects brought up to date for ${changed} candidate(s).` : "Every candidate record already has the current subjects." };
  },
);

/** Saves UNEB results typed in the results grid (JSON in one field: candidateId → subjectId → grade, plus overall result). */
export const saveUnebResults = action(
  { permission: "uneb.manage", revalidate: "/uneb", schema: z.object({ examLevel: unebLevelField, year: zs.int(), payload: unebResultsField }) },
  async ({ examLevel, year, payload }, user) => {
    const ids = payload.map((p) => p.candidateId);
    const recs = await prisma.unebCandidate.findMany({ where: { id: { in: ids }, examLevel, year }, include: { subjects: { include: { subject: { select: { category: true, name: true } } } }, student: { select: { firstName: true, lastName: true } } } });
    const errors: string[] = [];
    let saved = 0;
    await prisma.$transaction(async (tx) => {
      for (const p of payload) {
        const r = recs.find((x) => x.id === p.candidateId);
        if (!r) continue;
        for (const [entryId, raw] of Object.entries(p.grades)) {
          const e = r.subjects.find((x) => x.id === entryId);
          if (!e) continue;
          let grade: string | null = null;
          if (raw.trim()) {
            const g = normalizeGrade(examLevel, e.subject.category, raw);
            if ("error" in g) { errors.push(`${r.student.lastName} ${r.student.firstName}, ${e.subject.name}: ${g.error}`); continue; }
            grade = g.grade;
          }
          if (grade !== e.grade) { await tx.unebSubjectEntry.update({ where: { id: e.id }, data: { grade } }); e.grade = grade; saved++; }
        }
        const totalPoints = examLevel === "UACE" ? uaceTotal(r.subjects.map((e) => ({ category: e.subject.category, grade: e.grade }))) : null;
        const result = p.result?.trim() ? p.result.trim().slice(0, 60) : null;
        if (result !== r.result || totalPoints !== r.totalPoints) { await tx.unebCandidate.update({ where: { id: r.id }, data: { result, totalPoints, resultsAt: new Date() } }); saved++; }
      }
      if (errors.length) throw new UserError(`Nothing saved — fix these first: ${errors.slice(0, 5).join("; ")}${errors.length > 5 ? ` (and ${errors.length - 5} more)` : ""}`);
      await audit(user.id, "UNEB_RESULTS", "UnebCandidate", null, { examLevel, year, changes: saved }, tx);
    }, { timeout: 60_000 });
    return { ok: true, message: saved ? `UNEB results saved (${saved} change${saved === 1 ? "" : "s"}).` : "No changes." };
  },
);
