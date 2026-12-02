import "server-only";
import type { Tx } from "@/lib/db";
import { UserError } from "./action";
import { nextNumber } from "./counters";
import { classSubjectStatus } from "./class-subjects";
import type { Prisma } from "@prisma/client";
import { streamForCombination } from "./combination-stream";
import { audit } from "./audit";

export async function generateAdmissionNo(tx: Tx, year: number) {
  for (;;) {
    const n = await nextNumber(tx, `ADM-${year}`);
    const no = `BOHS/${year}/${String(n).padStart(4, "0")}`;
    if (!(await tx.student.findUnique({ where: { admissionNo: no } }))) return no;
  }
}

/** Default subject enrollment: the subjects compulsory in this O-Level class (Subjects by class), or the A-Level combination's subjects. */
export async function defaultSubjectIds(tx: Tx, classId: string, combinationId: string | null) {
  const cls = await tx.schoolClass.findUniqueOrThrow({ where: { id: classId } });
  if (cls.level === "A_LEVEL") {
    if (!combinationId) return [];
    const combo = await tx.combinationSubject.findMany({ where: { combinationId } });
    return combo.map((c) => c.subjectId);
  }
  const { status } = await classSubjectStatus(tx, classId);
  return [...status].filter(([, s]) => s === "COMPULSORY").map(([id]) => id);
}

export async function assertStreamInClass(tx: Tx, classId: string, streamId: string) {
  const s = await tx.stream.findUnique({ where: { id: streamId } });
  if (!s || s.classId !== classId) throw new UserError("The stream does not belong to the selected class.");
}

export async function currentYearOrThrow(tx: Tx) {
  const y = await tx.academicYear.findFirst({ where: { isCurrent: true } });
  if (!y) throw new UserError("Set a current academic year in Settings first.");
  return y;
}


/**
 * Registers one student inside the caller's transaction: admission number (automatic when blank), stream by A-Level
 * combination, enrolment for the year, the class's default subjects, primary parent/guardian, audit.
 * Used by Register student and by admitting an online application.
 */
export async function registerStudent(tx: Tx, input: {
  data: Omit<Prisma.StudentUncheckedCreateInput, "admissionNo"> & { admissionNo?: string | null; classId: string; streamId: string; admissionDate: Date; combinationId?: string | null };
  guardian?: { name: string; phone: string; email?: string | null; relationship?: string | null; occupation?: string | null } | null;
  userId: string;
  /** Enrol in this academic year (default: the current one). */
  academicYearId?: string;
  /** Year in an automatic admission number (default: year of the admission date) — e.g. the entry year for next year's intake. */
  admissionNoYear?: number;
}) {
  const { data, guardian, userId } = input;
  await assertStreamInClass(tx, data.classId, data.streamId);
  // S5–S6: the stream follows the combination's category (Arts / Sciences).
  data.streamId = (await streamForCombination(tx, data.classId, data.combinationId ?? null, data.streamId)) ?? data.streamId;
  const yearId = input.academicYearId ?? (await currentYearOrThrow(tx)).id;
  const admissionNo = data.admissionNo || (await generateAdmissionNo(tx, input.admissionNoYear ?? data.admissionDate.getUTCFullYear()));
  const s = await tx.student.create({ data: { ...data, admissionNo } });
  await tx.enrollment.create({ data: { studentId: s.id, academicYearId: yearId, classId: data.classId, streamId: data.streamId } });
  const subjectIds = await defaultSubjectIds(tx, data.classId, data.combinationId ?? null);
  if (subjectIds.length) await tx.studentSubject.createMany({ data: subjectIds.map((subjectId) => ({ studentId: s.id, subjectId, academicYearId: yearId })) });
  if (guardian?.name && guardian.phone) {
    const existing = await tx.guardian.findFirst({ where: { phone: guardian.phone, fullName: { equals: guardian.name, mode: "insensitive" } } });
    const g = existing ?? (await tx.guardian.create({ data: { fullName: guardian.name, phone: guardian.phone, email: guardian.email ?? null, occupation: guardian.occupation ?? null } }));
    await tx.studentGuardian.create({ data: { studentId: s.id, guardianId: g.id, relationship: guardian.relationship ?? "Parent", isPrimary: true } });
  }
  await audit(userId, "CREATE", "Student", s.id, { admissionNo }, tx);
  return s;
}
