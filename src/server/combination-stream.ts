import "server-only";
import type { Tx } from "@/lib/db";
import { pickStream } from "@/lib/combination-stream";
import { resolveCombination, type ComboSubject } from "@/lib/combination-from-subjects";
import { audit } from "./audit";

/** The stream an A-Level student with this combination belongs in (null = no rule applies: O-Level, no category, or no matching stream). */
export async function streamForCombination(tx: Tx, classId: string, combinationId: string | null | undefined, currentStreamId?: string | null) {
  if (!combinationId) return null;
  const [cls, combo] = await Promise.all([
    tx.schoolClass.findUnique({ where: { id: classId }, select: { level: true, streams: { select: { id: true, name: true, isActive: true, combinationCategory: true } } } }),
    tx.subjectCombination.findUnique({ where: { id: combinationId }, select: { category: true } }),
  ]);
  if (!cls || cls.level !== "A_LEVEL" || !combo?.category) return null;
  return pickStream(cls.streams, combo.category, currentStreamId);
}

/** Move a student to another stream of their class, keeping this year's enrolment in step (like Transfer stream). Returns true if moved. */
export async function moveToStream(tx: Tx, args: { studentId: string; fromStreamId: string; toStreamId: string | null; classId: string; academicYearId: string; userId: string; reason: string }) {
  if (!args.toStreamId || args.toStreamId === args.fromStreamId) return false;
  await tx.student.update({ where: { id: args.studentId }, data: { streamId: args.toStreamId } });
  await tx.enrollment.upsert({
    where: { studentId_academicYearId: { studentId: args.studentId, academicYearId: args.academicYearId } },
    update: { streamId: args.toStreamId },
    create: { studentId: args.studentId, academicYearId: args.academicYearId, classId: args.classId, streamId: args.toStreamId },
  });
  await audit(args.userId, "TRANSFER_STREAM", "Student", args.studentId, { from: args.fromStreamId, to: args.toStreamId, reason: args.reason }, tx);
  return true;
}

/**
 * S5–S6: the combination that a student's chosen subjects make (owner 2026-12-12) — the existing combination with exactly
 * those subjects, else a new one created here (code from the initials, e.g. LEG/ICT; General Paper added; audited
 * CREATE SubjectCombination "from subjects"). Null when the choice is not complete (3 principals + Sub-Maths or Sub-ICT).
 * A cache can be passed when many students are saved at once, so the subjects and combinations are read only once.
 */
export type ComboCache = { subjects: ComboSubject[]; combos: { id: string; code: string; isActive: boolean; category: string | null; subjectIds: string[] }[] };

export async function loadComboCache(tx: Tx): Promise<ComboCache> {
  const [subjects, combos] = await Promise.all([
    tx.subject.findMany({ where: { level: "A_LEVEL" }, select: { id: true, code: true, name: true, shortName: true, category: true } }),
    tx.subjectCombination.findMany({ select: { id: true, code: true, isActive: true, category: true, subjects: { select: { subjectId: true } } } }),
  ]);
  return { subjects, combos: combos.map((c) => ({ id: c.id, code: c.code, isActive: c.isActive, category: c.category, subjectIds: c.subjects.map((s) => s.subjectId) })) };
}

export async function combinationFromSubjects(tx: Tx, subjectIds: string[], opts: { currentId?: string | null; userId: string; cache?: ComboCache }) {
  const cache = opts.cache ?? (await loadComboCache(tx));
  const r = resolveCombination(subjectIds, cache.combos, cache.subjects, opts.currentId);
  if (r.kind === "incomplete") return { id: null, code: null, created: false };
  if (r.kind === "existing") {
    if (!r.combo.isActive) {
      await tx.subjectCombination.update({ where: { id: r.combo.id }, data: { isActive: true } });
      r.combo.isActive = true;
    }
    return { id: r.combo.id, code: r.combo.code, created: false };
  }
  const d = r.derived;
  const gp = cache.subjects.find((s) => s.code === "GP");
  const ids = [...d.principals.map((p) => p.id), d.subsidiary.id, ...(gp ? [gp.id] : [])];
  const combo = await tx.subjectCombination.create({
    data: { code: d.code, name: d.name, category: d.category, subjects: { create: ids.map((subjectId) => ({ subjectId })) } },
  });
  await audit(opts.userId, "CREATE", "SubjectCombination", combo.id, { code: d.code, name: d.name, category: d.category, via: "from subjects" }, tx);
  cache.combos.push({ id: combo.id, code: combo.code, isActive: true, category: d.category, subjectIds: ids });
  return { id: combo.id, code: combo.code, created: true };
}

/**
 * Data check: active S5–S6 students whose complete subjects make a different combination from the one recorded
 * (e.g. recorded BCA but taking Literature, Entrepreneurship, Geography + Sub-ICT). `becomes` = the code they would get.
 */
export async function combinationMismatches(tx: Tx, academicYearId: string) {
  const cache = await loadComboCache(tx);
  const students = await tx.student.findMany({
    where: { status: "ACTIVE", schoolClass: { level: "A_LEVEL" } },
    select: { id: true, combinationId: true, classId: true, streamId: true, combination: { select: { code: true } }, subjects: { where: { academicYearId }, select: { subjectId: true } } },
  });
  const out: { id: string; classId: string; streamId: string; combinationId: string | null; from: string | null; becomes: string; isNew: boolean; subjectIds: string[] }[] = [];
  for (const s of students) {
    const subjectIds = s.subjects.map((x) => x.subjectId);
    const r = resolveCombination(subjectIds, cache.combos, cache.subjects, s.combinationId);
    if (r.kind === "incomplete" || (r.kind === "existing" && r.combo.id === s.combinationId)) continue;
    out.push({ id: s.id, classId: s.classId, streamId: s.streamId, combinationId: s.combinationId, from: s.combination?.code ?? null, becomes: r.kind === "existing" ? r.combo.code : r.derived.code, isNew: r.kind === "new", subjectIds });
  }
  return out;
}
