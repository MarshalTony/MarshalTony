import "server-only";
import { prisma } from "@/lib/db";
import { absentStreak, summarise, type AttStatus, type AttSummary } from "@/lib/register";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

async function whoNames(userIds: string[]) {
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(userIds)] } }, select: { id: true, username: true, staff: { select: { firstName: true, lastName: true } } } });
  return new Map(users.map((u) => [u.id, u.staff ? `${u.staff.firstName} ${u.staff.lastName}` : u.username]));
}

export type StreamRegister = {
  streamId: string; classId: string; className: string; streamName: string; classTeacher: string | null; learners: number;
  taken: boolean; takenAt: Date | null; takenBy: string | null; counts: AttSummary;
};

/** Per active stream with learners: was the register taken on `iso`, by whom, and the counts. */
export async function registerForDate(iso: string, streamIds?: string[]): Promise<StreamRegister[]> {
  const streams = await prisma.stream.findMany({
    where: { isActive: true, ...(streamIds ? { id: { in: streamIds } } : {}), students: { some: { status: "ACTIVE" } } },
    include: { schoolClass: true, classTeacher: { select: { firstName: true, lastName: true } }, _count: { select: { students: { where: { status: "ACTIVE" } } } } },
    orderBy: [{ schoolClass: { order: "asc" } }, { name: "asc" }],
  });
  const recs = await prisma.studentAttendance.findMany({ where: { date: day(iso), streamId: { in: streams.map((s) => s.id) } }, select: { streamId: true, status: true, updatedAt: true, recordedById: true } });
  const names = await whoNames(recs.map((r) => r.recordedById));
  return streams.map((s) => {
    const mine = recs.filter((r) => r.streamId === s.id);
    const last = mine.reduce<(typeof mine)[number] | null>((a, r) => (!a || r.updatedAt > a.updatedAt ? r : a), null);
    const counts: Partial<Record<AttStatus, number>> = {};
    for (const r of mine) counts[r.status] = (counts[r.status] ?? 0) + 1;
    return {
      streamId: s.id, classId: s.classId, className: s.schoolClass.code, streamName: s.name,
      classTeacher: s.classTeacher ? `${s.classTeacher.firstName} ${s.classTeacher.lastName}` : null,
      learners: s._count.students, taken: mine.length > 0, takenAt: last?.updatedAt ?? null, takenBy: last ? names.get(last.recordedById) ?? null : null,
      counts: summarise(counts),
    };
  });
}

/** Learners marked absent on `iso` with their parent's contact and how many days in a row they have been absent. */
export async function absentees(iso: string, streamIds?: string[]) {
  const recs = await prisma.studentAttendance.findMany({
    where: { date: day(iso), status: "ABSENT", ...(streamIds ? { streamId: { in: streamIds } } : {}), student: { status: "ACTIVE" } },
    include: {
      student: {
        select: { id: true, firstName: true, lastName: true, otherNames: true, admissionNo: true, schoolClass: { select: { code: true, order: true } }, stream: { select: { name: true } },
          guardians: { where: { isPrimary: true }, take: 1, select: { guardian: { select: { fullName: true, phone: true } } } } },
      },
    },
  });
  const history = await prisma.studentAttendance.findMany({
    where: { studentId: { in: recs.map((r) => r.studentId) }, date: { lte: day(iso), gte: new Date(day(iso).getTime() - 60 * 86400_000) } },
    select: { studentId: true, status: true, date: true }, orderBy: { date: "desc" },
  });
  return recs.map((r) => ({
    ...r.student, remark: r.remark,
    guardian: r.student.guardians[0]?.guardian ?? null,
    streak: absentStreak(history.filter((h) => h.studentId === r.studentId).map((h) => h.status)),
  })).sort((a, b) => b.streak - a.streak || a.schoolClass.order - b.schoolClass.order || a.lastName.localeCompare(b.lastName));
}

/** Attendance summary per student between two dates (a term). */
export async function attendanceSummaries(studentIds: string[], from: Date, to: Date) {
  const rows = studentIds.length ? await prisma.studentAttendance.groupBy({ by: ["studentId", "status"], where: { studentId: { in: studentIds }, date: { gte: from, lte: to } }, _count: true }) : [];
  const out = new Map<string, AttSummary>();
  for (const id of studentIds) {
    const counts: Partial<Record<AttStatus, number>> = {};
    for (const r of rows) if (r.studentId === id) counts[r.status] = r._count;
    out.set(id, summarise(counts));
  }
  return out;
}
