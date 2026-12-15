import "server-only";
import { createHash } from "node:crypto";
import { prisma, type Tx } from "@/lib/db";
import { UserError } from "./action";
import { audit } from "./audit";
import { classSubjectStatus } from "./class-subjects";
import { defaultSubjectIds } from "./students";
import { nextYearSubjects, planPromotion, planSignature, type Plan, type PlanClass, type PlanOptions } from "@/lib/promote-all";

export type PromoteAllPreview = Plan & {
  fromYear: { id: string; name: string };
  toYear: { id: string; name: string };
  planKey: string;
  /** Active students already enrolled in the new year (promoted or repeating on the one-class page, or an earlier run). */
  alreadyInNewYear: number;
  /** Active students with no active enrolment in the current year: not moved (fix them on Data check first). */
  notEnrolled: number;
  /** Suspended students: not moved. */
  suspended: number;
  nextStreams: Record<string, { id: string; name: string }[]>;
};

const CHUNK = 4000;

/**
 * What a whole-school promotion from the current year into `toYearId` would do. Only students whose current-year
 * enrolment is still ACTIVE and who have no enrolment in the new year are included, so running it twice moves nobody twice.
 * `classIds` limits the classes (tests); the page uses every active class.
 */
export async function previewPromoteAll(tx: Tx, toYearId: string, opts: PlanOptions = {}, classIds?: string[]): Promise<PromoteAllPreview> {
  const fromYear = await tx.academicYear.findFirst({ where: { isCurrent: true } });
  if (!fromYear) throw new UserError("Set a current academic year in Settings first.");
  const toYear = await tx.academicYear.findUnique({ where: { id: toYearId } });
  if (!toYear) throw new UserError("Choose the academic year to promote into.");
  if (toYear.id === fromYear.id) throw new UserError("Choose the NEW academic year to promote into (it must differ from the current year).");
  if (toYear.startDate <= fromYear.startDate) throw new UserError(`${toYear.name} starts before ${fromYear.name}. Choose the year that comes next.`);

  const classes = await tx.schoolClass.findMany({
    where: { isActive: true, ...(classIds ? { id: { in: classIds } } : {}) },
    include: { streams: { select: { id: true, name: true, isActive: true, combinationCategory: true } } },
    orderBy: { order: "asc" },
  });
  const scope = { classId: { in: classes.map((c) => c.id) } };
  const [students, alreadyInNewYear, notEnrolled, suspended] = await Promise.all([
    tx.student.findMany({
      where: { ...scope, status: "ACTIVE", enrollments: { some: { academicYearId: fromYear.id, status: "ACTIVE" }, none: { academicYearId: toYear.id } } },
      select: { id: true, classId: true, streamId: true, combination: { select: { category: true } } },
      orderBy: { id: "asc" },
    }),
    tx.student.count({ where: { ...scope, status: "ACTIVE", enrollments: { some: { academicYearId: toYear.id } } } }),
    tx.student.count({ where: { ...scope, status: "ACTIVE", enrollments: { none: { academicYearId: toYear.id } }, NOT: { enrollments: { some: { academicYearId: fromYear.id, status: "ACTIVE" } } } } }),
    tx.student.count({ where: { ...scope, status: "SUSPENDED" } }),
  ]);
  const plan = planPromotion(classes as PlanClass[], students.map((s) => ({ id: s.id, classId: s.classId, streamId: s.streamId, category: s.combination?.category ?? null })), opts);
  const nextStreams: Record<string, { id: string; name: string }[]> = {};
  for (const c of plan.classes) {
    if (!c.toClassId) continue;
    const next = classes.find((x) => x.id === c.toClassId)!;
    nextStreams[c.toClassId] = next.streams.filter((s) => s.isActive).sort((a, b) => a.name.localeCompare(b.name)).map((s) => ({ id: s.id, name: s.name }));
  }
  return {
    ...plan, fromYear: { id: fromYear.id, name: fromYear.name }, toYear: { id: toYear.id, name: toYear.name },
    planKey: createHash("sha256").update(`${fromYear.id}>${toYear.id}|${planSignature(plan.moves)}`).digest("hex").slice(0, 32),
    alreadyInNewYear, notEnrolled, suspended, nextStreams,
  };
}

/** Runs the promotion inside the caller's transaction. Refuses if the plan differs from the preview the office confirmed. */
export async function applyPromoteAll(tx: Tx, userId: string, toYearId: string, planKey: string, opts: PlanOptions = {}, classIds?: string[]) {
  const p = await previewPromoteAll(tx, toYearId, opts, classIds);
  if (!p.moves.length) throw new UserError(`Nobody is left to promote: every active student is already enrolled in ${p.toYear.name}.`);
  if (p.problems.length) throw new UserError(p.problems[0]);
  if (p.planKey !== planKey) throw new UserError("The students or choices changed since this page was opened. Look at the new numbers and press the button again.");

  const fromYear = await tx.academicYear.findUniqueOrThrow({ where: { id: p.fromYear.id } });
  const classes = await tx.schoolClass.findMany({ where: { id: { in: [...new Set(p.moves.flatMap((m) => [m.fromClassId, m.toClassId ?? m.fromClassId]))] } } });
  const cls = new Map(classes.map((c) => [c.id, c]));
  const promote = p.moves.filter((m) => m.decision === "PROMOTE");
  const complete = p.moves.filter((m) => m.decision === "COMPLETE");

  // 1. Students who finish: Completed (GRADUATED), left at the end of the current year.
  for (const classId of new Set(complete.map((m) => m.fromClassId))) {
    const ids = complete.filter((m) => m.fromClassId === classId).map((m) => m.studentId);
    await tx.student.updateMany({ where: { id: { in: ids } }, data: { status: "GRADUATED", exitDate: fromYear.endDate, exitReason: `Completed ${cls.get(classId)!.name}` } });
  }
  if (complete.length) await tx.enrollment.updateMany({ where: { academicYearId: fromYear.id, studentId: { in: complete.map((m) => m.studentId) } }, data: { status: "COMPLETED" } });

  // 2. Students who move up: this year's enrolment → PROMOTED, a new enrolment in the new year, class and stream on the record.
  if (promote.length) {
    await tx.enrollment.updateMany({ where: { academicYearId: fromYear.id, studentId: { in: promote.map((m) => m.studentId) } }, data: { status: "PROMOTED" } });
    // No skipDuplicates: if another run got there first, the unique (student, year) key stops this one and nothing is changed.
    for (let i = 0; i < promote.length; i += CHUNK) {
      await tx.enrollment.createMany({ data: promote.slice(i, i + CHUNK).map((m) => ({ studentId: m.studentId, academicYearId: p.toYear.id, classId: m.toClassId!, streamId: m.toStreamId! })) });
    }
    const groups = new Map<string, string[]>();
    for (const m of promote) groups.set(`${m.toClassId}|${m.toStreamId}`, [...(groups.get(`${m.toClassId}|${m.toStreamId}`) ?? []), m.studentId]);
    for (const [key, ids] of groups) {
      const [classId, streamId] = key.split("|");
      await tx.student.updateMany({ where: { id: { in: ids } }, data: { classId, streamId } });
    }

    // 3. Subjects for the new year.
    const current = await tx.studentSubject.findMany({ where: { academicYearId: fromYear.id, studentId: { in: promote.map((m) => m.studentId) } }, select: { studentId: true, subjectId: true } });
    const taken = new Map<string, string[]>();
    for (const r of current) taken.set(r.studentId, [...(taken.get(r.studentId) ?? []), r.subjectId]);
    const status = new Map<string, Map<string, string>>();
    for (const id of new Set(promote.flatMap((m) => [m.fromClassId, m.toClassId!]))) status.set(id, (await classSubjectStatus(tx, id)).status);
    const levelChange = promote.filter((m) => cls.get(m.fromClassId)!.level !== cls.get(m.toClassId!)!.level);
    const combos = levelChange.length
      ? new Map((await tx.student.findMany({ where: { id: { in: levelChange.map((m) => m.studentId) } }, select: { id: true, combinationId: true } })).map((s) => [s.id, s.combinationId]))
      : new Map<string, string | null>();
    const fallbackCache = new Map<string, string[]>();
    const rows: { studentId: string; subjectId: string; academicYearId: string }[] = [];
    for (const m of promote) {
      const from = cls.get(m.fromClassId)!, to = cls.get(m.toClassId!)!;
      let fallback: string[] = [];
      if (from.level !== to.level) {
        const k = `${to.id}|${combos.get(m.studentId) ?? ""}`;
        if (!fallbackCache.has(k)) fallbackCache.set(k, await defaultSubjectIds(tx, to.id, combos.get(m.studentId) ?? null));
        fallback = fallbackCache.get(k)!;
      }
      for (const subjectId of nextYearSubjects(from.level, to.level, taken.get(m.studentId) ?? [], status.get(from.id)!, status.get(to.id)!, fallback)) {
        rows.push({ studentId: m.studentId, subjectId, academicYearId: p.toYear.id });
      }
    }
    for (let i = 0; i < rows.length; i += CHUNK) await tx.studentSubject.createMany({ data: rows.slice(i, i + CHUNK), skipDuplicates: true });
  }

  const byClass = Object.fromEntries(p.classes.map((c) => [c.className, c.action === "PROMOTE" ? `${c.count} → ${c.toClassName}` : `${c.count} completed`]));
  await audit(userId, "PROMOTE_ALL", "AcademicYear", p.toYear.id, { from: p.fromYear.name, to: p.toYear.name, promoted: promote.length, completed: complete.length, ...byClass }, tx);
  return { promoted: promote.length, completed: complete.length, toYear: p.toYear.name };
}

/** For the page: the preview outside a transaction. */
export function previewPromoteAllNow(toYearId: string, opts: PlanOptions = {}) {
  return previewPromoteAll(prisma, toYearId, opts);
}
