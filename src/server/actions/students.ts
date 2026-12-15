"use server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { action, zs, UserError } from "../action";
import { audit } from "../audit";
import { upperOpt } from "../schemas";
import { fileFrom, saveUpload } from "../storage";
import { defaultSubjectIds, assertStreamInClass, currentYearOrThrow, registerStudent } from "../students";
import { generateTempPassword, hashPassword } from "../passwords";
import { deleteStudentRecord, restoreStudent as restoreStudentRecord, softDeleteStudent } from "../deletion";
import { aLevelProblems } from "@/lib/alevel";
import { classSubjectStatus } from "../class-subjects";
import { combinationFromSubjects, combinationMismatches, loadComboCache, moveToStream, streamForCombination } from "../combination-stream";
import { pickStream } from "@/lib/combination-stream";
import { contactRowSchema, saveParentContacts as saveContacts } from "../parent-contacts";
import { applyPromoteAll } from "../promote-all";
import { HOME_TEXT_KEYS, normalizeHome } from "@/lib/home-location";
import { matchUgandaHome } from "../geo-ug";

const studentFields = {
  admissionNo: upperOpt(30),
  firstName: zs.str(60), lastName: zs.str(60), otherNames: zs.optStr(60),
  gender: z.enum(["MALE", "FEMALE"]), dateOfBirth: zs.optDate(), admissionDate: zs.date(),
  classId: zs.id(), streamId: zs.id(), residence: z.enum(["DAY", "BOARDING"]), combinationId: zs.optId(),
  nationality: zs.optStr(40), religion: zs.optStr(40), homeAddress: zs.optStr(200), previousSchool: zs.optStr(120),
  medicalInfo: zs.optStr(1000), emergencyContactName: zs.optStr(100), emergencyContactPhone: zs.optPhone(),
  unebIndexNo: zs.optStr(30), priorExamIndexNo: zs.optStr(30), priorExamYear: zs.optInt(), linNumber: zs.optStr(30), schoolPayCode: zs.optStr(30), houseId: zs.optId(),
  // Home location (country, then District → … → Village / LC 1 for Uganda) — tidied by normalizeHome.
  homeCountry: zs.optStr(80), homeDistrict: zs.optStr(80), homeCounty: zs.optStr(80), homeSubCounty: zs.optStr(80), homeParish: zs.optStr(80), homeVillage: zs.optStr(80), homeVillageId: zs.optInt(),
};

export const createStudent = action(
  {
    permission: "students.manage",
    revalidate: "/students",
    schema: z.object({
      ...studentFields,
      gName: zs.optStr(120), gPhone: zs.optPhone(), gEmail: zs.email(), gRelationship: zs.optStr(30), gOccupation: zs.optStr(80),
    }),
  },
  async ({ gName, gPhone, gEmail, gRelationship, gOccupation, ...data }, user, fd) => {
    if (gName && !gPhone) throw new UserError("Enter the parent/guardian telephone number.");
    const photo = fileFrom(fd, "photo");
    const photoFileId = photo ? (await saveUpload(photo, "STUDENT_PHOTO", user.id, { imagesOnly: true })).id : null;
    const student = await prisma.$transaction((tx) => registerStudent(tx, {
      data: { ...data, ...normalizeHome(data), photoFileId },
      guardian: gName && gPhone ? { name: gName, phone: gPhone, email: gEmail, relationship: gRelationship, occupation: gOccupation } : null,
      userId: user.id,
    }));
    return { ok: true, message: `Student registered: ${student.admissionNo}`, redirect: `/students/${student.id}` };
  },
);

export const updateStudent = action(
  { permission: "students.manage", schema: z.object({ id: zs.id(), ...studentFields }) },
  async ({ id, classId, streamId, ...data }, user, fd) => {
    const before = await prisma.student.findUniqueOrThrow({ where: { id } });
    if (classId !== before.classId || streamId !== before.streamId)
      throw new UserError("Use 'Transfer stream' or promotion to change a student's class or stream, so history is kept.");
    const photo = fileFrom(fd, "photo");
    const photoFileId = photo ? (await saveUpload(photo, "STUDENT_PHOTO", user.id, { imagesOnly: true })).id : undefined;
    const admissionNo = data.admissionNo ?? before.admissionNo;
    Object.assign(data, normalizeHome(data));
    await prisma.student.update({ where: { id }, data: { ...data, admissionNo, ...(photoFileId ? { photoFileId } : {}) } });
    const changed = Object.fromEntries(Object.entries(data).filter(([k, v]) => String((before as any)[k] ?? "") !== String(v ?? "")).map(([k]) => [k, true]));
    await audit(user.id, "UPDATE", "Student", id, { changed: Object.keys(changed), photoChanged: !!photoFileId });
    return { ok: true, message: "Student record updated.", redirect: `/students/${id}` };
  },
);

export const transferStream = action(
  { permission: "students.manage", schema: z.object({ id: zs.id(), streamId: zs.id(), reason: zs.optStr(200) }) },
  async ({ id, streamId, reason }, user) => {
    await prisma.$transaction(async (tx) => {
      const s = await tx.student.findUniqueOrThrow({ where: { id } });
      await assertStreamInClass(tx, s.classId, streamId);
      const year = await currentYearOrThrow(tx);
      await tx.student.update({ where: { id }, data: { streamId } });
      await tx.enrollment.upsert({
        where: { studentId_academicYearId: { studentId: id, academicYearId: year.id } },
        update: { streamId },
        create: { studentId: id, academicYearId: year.id, classId: s.classId, streamId },
      });
      await audit(user.id, "TRANSFER_STREAM", "Student", id, { from: s.streamId, to: streamId, reason }, tx);
    });
    return { ok: true, message: "Student moved to the new stream." };
  },
);

export const changeStudentStatus = action(
  {
    permission: "students.manage",
    schema: z.object({ id: zs.id(), status: z.enum(["ACTIVE", "SUSPENDED", "WITHDRAWN", "TRANSFERRED", "GRADUATED", "EXPELLED"]), exitDate: zs.optDate(), exitReason: zs.optStr(300) }),
  },
  async ({ id, status, exitDate, exitReason }, user) => {
    const leaving = ["WITHDRAWN", "TRANSFERRED", "GRADUATED", "EXPELLED"].includes(status);
    if (leaving && !exitDate) throw new UserError("Enter the date the student left.");
    const current = await prisma.student.findUnique({ where: { id }, select: { status: true } });
    if (current?.status === "DELETED") throw new UserError("This student is in the Deleted list — use Restore first.");
    await prisma.$transaction(async (tx) => {
      const s = await tx.student.update({ where: { id }, data: { status, exitDate: leaving ? exitDate : null, exitReason: leaving ? exitReason : null } });
      const year = await tx.academicYear.findFirst({ where: { isCurrent: true } });
      if (year && leaving) {
        await tx.enrollment.updateMany({ where: { studentId: id, academicYearId: year.id }, data: { status: status === "GRADUATED" ? "COMPLETED" : "WITHDRAWN" } });
      }
      // Disable portal access for students who have left
      if (leaving && s.userId) await tx.user.update({ where: { id: s.userId }, data: { isActive: false } });
      await audit(user.id, "CHANGE_STATUS", "Student", id, { status, exitDate, exitReason }, tx);
    });
    return { ok: true, message: `Status changed to ${status.toLowerCase()}.` };
  },
);

export const setStudentSubjects = action(
  { permission: ["students.manage", "academics.manage"], schema: z.object({ id: zs.id(), subjectIds: zs.ids(), combinationId: zs.optId() }) },
  async ({ id, subjectIds, combinationId: postedCombinationId }, user) => {
    let movedTo: string | null = null;
    let combo: { code: string | null; created: boolean; aLevel: boolean } = { code: null, created: false, aLevel: false };
    await prisma.$transaction(async (tx) => {
      const year = await currentYearOrThrow(tx);
      const student = await tx.student.findUniqueOrThrow({ where: { id }, include: { schoolClass: true } });
      const subs = await tx.subject.findMany({ where: { id: { in: subjectIds } } });
      if (subs.some((s) => s.level !== student.schoolClass.level)) throw new UserError("All subjects must belong to the student's level.");
      if (student.schoolClass.level === "O_LEVEL") {
        // A subject not offered in this class can't be added (one the student already has may stay).
        const { status } = await classSubjectStatus(tx, student.classId);
        const had = new Set((await tx.studentSubject.findMany({ where: { studentId: id, academicYearId: year.id }, select: { subjectId: true } })).map((x) => x.subjectId));
        const bad = subs.filter((s) => status.get(s.id) === "NOT_OFFERED" && !had.has(s.id));
        if (bad.length) throw new UserError(`${bad.map((s) => s.name).join(", ")} ${bad.length === 1 ? "is" : "are"} not offered in ${student.schoolClass.name} (Classes & Subjects → Subjects by class).`);
      }
      if (student.schoolClass.level === "A_LEVEL") {
        const problems = aLevelProblems(subs);
        if (problems.length) throw new UserError(`S5–S6 take at most 3 principal subjects plus General Paper and either Sub-Maths or Sub-ICT: ${problems.join("; ")}.`);
      }
      // S5–S6: the combination follows the subjects (found, or created when new — e.g. LEG/ICT).
      let combinationId = postedCombinationId;
      if (student.schoolClass.level === "A_LEVEL") {
        const c = await combinationFromSubjects(tx, subjectIds, { currentId: student.combinationId, userId: user.id });
        combinationId = c.id;
        combo = { code: c.code, created: c.created, aLevel: true };
      }
      await tx.student.update({ where: { id }, data: { combinationId } });
      // S5–S6: a combination in the other category moves the student to that category's stream.
      const to = await streamForCombination(tx, student.classId, combinationId, student.streamId);
      movedTo = (await moveToStream(tx, { studentId: id, fromStreamId: student.streamId, toStreamId: to, classId: student.classId, academicYearId: year.id, userId: user.id, reason: "combination category" })) ? to : null;
      await tx.studentSubject.deleteMany({ where: { studentId: id, academicYearId: year.id, subjectId: { notIn: subjectIds } } });
      for (const subjectId of subjectIds) {
        await tx.studentSubject.upsert({
          where: { studentId_subjectId_academicYearId: { studentId: id, subjectId, academicYearId: year.id } },
          update: {}, create: { studentId: id, subjectId, academicYearId: year.id },
        });
      }
      await audit(user.id, "SET_SUBJECTS", "Student", id, { subjectIds, combinationId }, tx);
    });
    const stream = movedTo ? await prisma.stream.findUnique({ where: { id: movedTo }, select: { name: true } }) : null;
    const comboNote = !combo.aLevel ? "" : combo.code ? ` Combination: ${combo.code}${combo.created ? " (new combination added)" : ""}.` : " No combination yet: choose 3 principal subjects and Sub-Maths or Sub-ICT.";
    return { ok: true, message: `Subjects updated for the current year.${comboNote}${stream ? ` Moved to stream ${stream.name} to match the combination.` : ""}` };
  },
);

/**
 * End-of-year promotion. Each student gets a decision:
 *  PROMOTE → next class (stream with the same name if it exists, else the chosen fallback stream)
 *  REPEAT  → same class in the new year
 *  GRADUATE → status GRADUATED (S4 / S6 leavers)
 * Previous-year enrollment is kept as history.
 */
export const promoteStudents = action(
  {
    permission: "students.manage",
    revalidate: "/students",
    schema: z.object({ fromClassId: zs.id(), toYearId: zs.id(), fallbackStreamId: zs.optId(), decisions: z.string() }),
  },
  async ({ fromClassId, toYearId, fallbackStreamId, decisions }, user) => {
    const map = z.record(z.enum(["PROMOTE", "REPEAT", "GRADUATE", "SKIP"])).parse(JSON.parse(decisions));
    const summary = await prisma.$transaction(async (tx) => {
      const from = await tx.schoolClass.findUniqueOrThrow({ where: { id: fromClassId } });
      const next = await tx.schoolClass.findFirst({ where: { order: from.order + 1, isActive: true }, include: { streams: true } });
      const toYear = await tx.academicYear.findUniqueOrThrow({ where: { id: toYearId } });
      const fromYear = await currentYearOrThrow(tx);
      if (toYear.id === fromYear.id) throw new UserError("Choose the NEW academic year to promote into (it must differ from the current year).");
      const students = await tx.student.findMany({ where: { classId: fromClassId, status: "ACTIVE", id: { in: Object.keys(map) } }, include: { stream: true, combination: { select: { category: true } } } });
      const counts = { PROMOTE: 0, REPEAT: 0, GRADUATE: 0, SKIP: 0 };
      for (const s of students) {
        const d = map[s.id];
        counts[d]++;
        if (d === "SKIP") continue;
        if (d === "GRADUATE") {
          await tx.student.update({ where: { id: s.id }, data: { status: "GRADUATED", exitDate: toYear.startDate, exitReason: `Completed ${from.name}` } });
          await tx.enrollment.updateMany({ where: { studentId: s.id, academicYearId: fromYear.id }, data: { status: "COMPLETED" } });
          continue;
        }
        let classId = fromClassId;
        let streamId = s.streamId;
        if (d === "PROMOTE") {
          if (!next) throw new UserError(`${from.name} has no next class; use Graduate for these students.`);
          classId = next.id;
          const same = next.streams.find((x) => x.name === s.stream.name);
          // S5 → S6: the stream that holds the combination's category (Arts / Sciences) comes first.
          const byCombination = next.level === "A_LEVEL" ? pickStream(next.streams, s.combination?.category, null) : null;
          if (byCombination) streamId = byCombination;
          else if (same) streamId = same.id;
          else if (fallbackStreamId && next.streams.some((x) => x.id === fallbackStreamId)) streamId = fallbackStreamId;
          else throw new UserError(`${next.name} has no stream "${s.stream.name}". Choose a fallback stream.`);
        }
        await tx.enrollment.updateMany({ where: { studentId: s.id, academicYearId: fromYear.id }, data: { status: d === "PROMOTE" ? "PROMOTED" : "REPEATED" } });
        await tx.enrollment.upsert({
          where: { studentId_academicYearId: { studentId: s.id, academicYearId: toYear.id } },
          update: { classId, streamId, status: "ACTIVE" },
          create: { studentId: s.id, academicYearId: toYear.id, classId, streamId },
        });
        await tx.student.update({ where: { id: s.id }, data: { classId, streamId } });
        // Carry subject enrollment into the new year (O-Level compulsory defaults or same combination)
        const subjectIds = d === "REPEAT"
          ? (await tx.studentSubject.findMany({ where: { studentId: s.id, academicYearId: fromYear.id } })).map((x) => x.subjectId)
          : await defaultSubjectIds(tx, classId, s.combinationId);
        for (const subjectId of subjectIds) {
          await tx.studentSubject.upsert({
            where: { studentId_subjectId_academicYearId: { studentId: s.id, subjectId, academicYearId: toYear.id } },
            update: {}, create: { studentId: s.id, subjectId, academicYearId: toYear.id },
          });
        }
      }
      await audit(user.id, "PROMOTE", "SchoolClass", fromClassId, { toYear: toYear.name, ...counts }, tx);
      return counts;
    }, { timeout: 60_000 });
    return { ok: true, message: `Done: ${summary.PROMOTE} promoted, ${summary.REPEAT} repeating, ${summary.GRADUATE} graduated.` };
  },
);

/** Whole school at once (Students → Manage → Promote → Promote all classes). Same rules as the preview on that page. */
export const promoteAllStudents = action(
  {
    permission: "students.manage",
    revalidate: "/students",
    schema: z.object({ toYearId: zs.id(), planKey: z.string().min(8).max(64), continueToNextLevel: zs.bool(), streamMap: z.string().max(20000).optional() }),
  },
  async ({ toYearId, planKey, continueToNextLevel, streamMap }, user) => {
    const map = z.record(z.string().max(40)).parse(streamMap ? JSON.parse(streamMap) : {});
    const r = await prisma.$transaction(
      (tx) => applyPromoteAll(tx, user.id, toYearId, planKey, { continueToNextLevel, streamMap: map }),
      { timeout: 55_000, maxWait: 10_000 },
    );
    return { ok: true, message: `Done: ${r.promoted} students moved up into ${r.toYear}${r.completed ? `, ${r.completed} completed school` : ""}.` };
  },
);

// ---------------- Guardians ----------------
const guardianFields = { fullName: zs.str(120), phone: zs.phone(), altPhone: zs.optPhone(), email: zs.email(), occupation: zs.optStr(80), address: zs.optStr(200), nationalId: zs.optStr(30) };

export const saveGuardian = action(
  { permission: "guardians.manage", revalidate: "/guardians", schema: z.object({ id: zs.optId(), ...guardianFields, studentId: zs.optId(), relationship: zs.optStr(30), isPrimary: zs.bool() }) },
  async ({ id, studentId, relationship, isPrimary, ...data }, user) => {
    const g = await prisma.$transaction(async (tx) => {
      const g = id ? await tx.guardian.update({ where: { id }, data }) : await tx.guardian.create({ data });
      if (studentId) {
        if (isPrimary) await tx.studentGuardian.updateMany({ where: { studentId }, data: { isPrimary: false } });
        await tx.studentGuardian.upsert({
          where: { studentId_guardianId: { studentId, guardianId: g.id } },
          update: { relationship: relationship ?? "Parent", isPrimary },
          create: { studentId, guardianId: g.id, relationship: relationship ?? "Parent", isPrimary },
        });
      }
      await audit(user.id, id ? "UPDATE" : "CREATE", "Guardian", g.id, { studentId }, tx);
      return g;
    });
    return { ok: true, message: "Parent/guardian saved.", data: { id: g.id } };
  },
);

export const linkGuardian = action(
  { permission: "guardians.manage", schema: z.object({ studentId: zs.id(), guardianId: zs.id(), relationship: zs.str(30), isPrimary: zs.bool() }) },
  async ({ studentId, guardianId, relationship, isPrimary }, user) => {
    await prisma.$transaction(async (tx) => {
      if (isPrimary) await tx.studentGuardian.updateMany({ where: { studentId }, data: { isPrimary: false } });
      await tx.studentGuardian.upsert({
        where: { studentId_guardianId: { studentId, guardianId } },
        update: { relationship, isPrimary }, create: { studentId, guardianId, relationship, isPrimary },
      });
      await audit(user.id, "LINK", "StudentGuardian", `${studentId}:${guardianId}`, { relationship }, tx);
    });
    return { ok: true, message: "Guardian linked to student." };
  },
);

export const unlinkGuardian = action(
  { permission: "guardians.manage", schema: z.object({ studentId: zs.id(), guardianId: zs.id() }) },
  async ({ studentId, guardianId }, user) => {
    await prisma.studentGuardian.delete({ where: { studentId_guardianId: { studentId, guardianId } } });
    await audit(user.id, "UNLINK", "StudentGuardian", `${studentId}:${guardianId}`);
    return { ok: true, message: "Guardian unlinked." };
  },
);

async function uniqueUsername(base: string) {
  const clean = base.toLowerCase().replace(/[^a-z0-9.]/g, "").slice(0, 30) || "user";
  let name = clean;
  for (let i = 2; await prisma.user.findUnique({ where: { username: name } }); i++) name = `${clean}${i}`;
  return name;
}

export const createGuardianAccount = action(
  { permission: "guardians.manage", schema: z.object({ guardianId: zs.id() }) },
  async ({ guardianId }, user) => {
    const g = await prisma.guardian.findUniqueOrThrow({ where: { id: guardianId } });
    if (g.userId) throw new UserError("This parent already has a portal account. Use Settings → Users to reset the password.");
    const role = await prisma.role.findUniqueOrThrow({ where: { code: "PARENT" } });
    const username = await uniqueUsername(g.phone.replace(/\D/g, "").slice(-9) ? `p${g.phone.replace(/\D/g, "").slice(-9)}` : g.fullName);
    const temp = generateTempPassword();
    const emailTaken = g.email ? await prisma.user.findUnique({ where: { email: g.email } }) : null;
    const u = await prisma.user.create({
      data: {
        username, fullName: g.fullName, email: emailTaken ? null : g.email, phone: g.phone, passwordHash: await hashPassword(temp),
        mustChangePassword: true, roles: { create: [{ roleId: role.id }] }, guardian: { connect: { id: g.id } },
      },
    });
    await audit(user.id, "CREATE_PORTAL_ACCOUNT", "Guardian", g.id, { userId: u.id, username });
    return { ok: true, message: `Parent portal account created. Username: ${username} · Temporary password: ${temp}` };
  },
);

export const createStudentAccount = action(
  { permission: "students.manage", schema: z.object({ studentId: zs.id() }) },
  async ({ studentId }, user) => {
    const s = await prisma.student.findUniqueOrThrow({ where: { id: studentId } });
    if (s.userId) throw new UserError("This student already has a portal account.");
    if (s.status !== "ACTIVE") throw new UserError("Only active students can have portal accounts.");
    const role = await prisma.role.findUniqueOrThrow({ where: { code: "STUDENT" } });
    const username = await uniqueUsername(s.admissionNo.replace(/\//g, "."));
    const temp = generateTempPassword();
    const u = await prisma.user.create({
      data: {
        username, fullName: `${s.firstName} ${s.lastName}`, passwordHash: await hashPassword(temp), mustChangePassword: true,
        roles: { create: [{ roleId: role.id }] }, student: { connect: { id: s.id } },
      },
    });
    await audit(user.id, "CREATE_PORTAL_ACCOUNT", "Student", s.id, { userId: u.id, username });
    return { ok: true, message: `Student portal account created. Username: ${username} · Temporary password: ${temp}` };
  },
);

/** Delete = move to the Deleted list (restorable). */
export const deleteStudent = action(
  { permission: "students.manage", revalidate: "/students", schema: z.object({ id: zs.id(), fromProfile: zs.bool() }) },
  async ({ id, fromProfile }, user) => {
    const s = await softDeleteStudent(id, user.id);
    const message = `${s.firstName} ${s.lastName} (${s.admissionNo}) was moved to Deleted. You can restore them from Students → Deleted.`;
    return { ok: true, message, ...(fromProfile ? { serverRedirect: "/students?deleted=1" } : {}) };
  },
);

/** Restore a deleted student (back to the status they had, normally Active). */
export const restoreStudent = action(
  { permission: "students.manage", revalidate: "/students", schema: z.object({ id: zs.id() }) },
  async ({ id }, user) => {
    const s = await restoreStudentRecord(id, user.id);
    return { ok: true, message: `${s.firstName} ${s.lastName} (${s.admissionNo}) is restored (${s.status.toLowerCase()}).` };
  },
);

/** Erase a deleted record for good (only records with no history — entered by mistake). */
export const deleteStudentPermanently = action(
  { permission: "students.manage", revalidate: "/students", schema: z.object({ id: zs.id() }) },
  async ({ id }, user) => {
    const s = await deleteStudentRecord(id, user.id);
    return { ok: true, message: `${s.firstName} ${s.lastName} (${s.admissionNo}) was deleted permanently.` };
  },
);

const bulkRow = z.object({
  id: zs.id(),
  lastName: z.string().trim().min(1, "Last name is required").max(60),
  firstName: z.string().trim().min(1, "First name is required").max(60),
  otherNames: z.string().trim().max(60).optional().default(""),
  gender: z.enum(["MALE", "FEMALE"]),
  dateOfBirth: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date of birth")]).optional().default(""),
  streamId: zs.id(),
  residence: z.enum(["DAY", "BOARDING"]),
  linNumber: z.string().trim().max(30).optional().default(""),
  schoolPayCode: z.string().trim().max(30).optional().default(""),
  combinationId: z.string().max(40).optional().default(""),
  houseId: z.string().max(40).optional().default(""),
  electives: z.array(z.string().max(40)).max(60),
  homeDistrict: z.string().max(80).optional().default(""), homeCounty: z.string().max(80).optional().default(""),
  homeSubCounty: z.string().max(80).optional().default(""), homeParish: z.string().max(80).optional().default(""),
  homeVillage: z.string().max(80).optional().default(""),
});

/**
 * Bulk edit of one class (Students → Bulk edit): names, gender, date of birth, stream, day/boarding, LIN, SchoolPay code,
 * A-Level combination and elective subjects for the current year. Only the rows the page marks as changed are sent.
 * Compulsory subjects are never touched. Stream changes also update the current-year enrollment (as Transfer stream).
 */
export const bulkUpdateStudents = action(
  { permission: "students.manage", revalidate: "/students", schema: z.object({ classId: zs.id(), rows: z.string().max(2_000_000) }) },
  async ({ classId, rows: raw }, user) => {
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { throw new UserError("Could not read the changes. Reload the page and try again."); }
    const rows = z.array(bulkRow).max(1000).parse(parsed);
    if (!rows.length) return { ok: true, message: "No changes to save." };
    const n = await prisma.$transaction(async (tx) => {
      const year = await currentYearOrThrow(tx);
      const cls = await tx.schoolClass.findUniqueOrThrow({ where: { id: classId }, include: { streams: true } });
      const streamIds = new Set(cls.streams.map((s) => s.id));
      // Only non-compulsory subjects of this level can be ticked here.
      // Subjects the learners may choose in this class: O-Level = optional in this class (Subjects by class); A-Level = principal/subsidiary.
      const { status: classStatus } = await classSubjectStatus(tx, classId);
      const levelSubjects = await tx.subject.findMany({ where: { level: cls.level, category: { not: "COMPULSORY" } }, select: { id: true, code: true, name: true, category: true } });
      const electiveIds = new Set(cls.level === "O_LEVEL" ? [...classStatus].filter(([, s]) => s === "OPTIONAL").map(([id]) => id) : levelSubjects.map((s) => s.id));
      const combos = await tx.subjectCombination.findMany({ select: { id: true, category: true } });
      const comboCategory = new Map(combos.map((c) => [c.id, c.category as string | null]));
      const houseIds = new Set((await tx.house.findMany({ select: { id: true } })).map((h) => h.id));
      const before = new Map((await tx.student.findMany({
        where: { id: { in: rows.map((r) => r.id) } },
        include: { subjects: { where: { academicYearId: year.id }, select: { subjectId: true } } },
      })).map((s) => [s.id, s]));
      let changedStudents = 0;
      let comboCache: Awaited<ReturnType<typeof loadComboCache>> | undefined;
      const created: string[] = [];
      for (const r of rows) {
        const b = before.get(r.id);
        const who = `${r.lastName} ${r.firstName}`;
        if (!b || b.classId !== classId) throw new UserError(`${who} is not in ${cls.name}. Reload the page.`);
        if (!streamIds.has(r.streamId)) throw new UserError(`${who}: choose a stream of ${cls.name}.`);
        const bad = r.electives.find((id) => !electiveIds.has(id));
        if (bad) throw new UserError(`${who}: one of the ticked subjects is not an elective for ${cls.name}.`);
        let combinationId = b.combinationId;
        if (r.houseId && !houseIds.has(r.houseId)) throw new UserError(`${who}: unknown house. Reload the page.`);
        const hadSubjects = b.subjects.map((x) => x.subjectId).filter((sid) => electiveIds.has(sid)).sort().join();
        if (cls.level === "A_LEVEL") {
          const problems = aLevelProblems(levelSubjects.filter((x) => r.electives.includes(x.id)));
          if (problems.length) throw new UserError(`${who}: ${problems.join("; ")} (S5–S6: max 3 principals + General Paper + Sub-Maths or Sub-ICT).`);
          // The combination follows the subjects (owner 2026-12-12): only when the ticks changed, so other edits never touch it.
          if ([...r.electives].sort().join() !== hadSubjects) {
            comboCache ??= await loadComboCache(tx);
            const c = await combinationFromSubjects(tx, r.electives, { currentId: b.combinationId, userId: user.id, cache: comboCache });
            combinationId = c.id;
            if (c.created) created.push(c.code!);
          }
        }

        // S5–S6: the stream follows the combination's category when a stream holds it.
        const category = combinationId ? (comboCache?.combos.find((c) => c.id === combinationId)?.category ?? comboCategory.get(combinationId)) : null;
        if (cls.level === "A_LEVEL" && combinationId) r.streamId = pickStream(cls.streams, category, r.streamId) ?? r.streamId;
        const dob = r.dateOfBirth ? new Date(`${r.dateOfBirth}T00:00:00.000Z`) : null;
        if (dob && (Number.isNaN(dob.getTime()) || dob > new Date() || dob.getUTCFullYear() < 1950)) throw new UserError(`${who}: check the date of birth.`);
        const data = {
          lastName: r.lastName, firstName: r.firstName, otherNames: r.otherNames || null, gender: r.gender, residence: r.residence, dateOfBirth: dob,
          linNumber: r.linNumber || null, schoolPayCode: r.schoolPayCode || null, combinationId, houseId: r.houseId || null,
          // Home (Uganda): only when one of its boxes changed — typed names take the list's spelling, the county is filled in.
          ...(HOME_TEXT_KEYS.some((k) => (r[k] ?? "").trim() !== (b[k] ?? "")) ? matchUgandaHome(r).home : {}),
        };
        const str = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ""));
        const changed = (Object.keys(data) as (keyof typeof data)[]).filter((k) => str(b[k]) !== str(data[k]));
        const streamChanged = r.streamId !== b.streamId;
        const had = new Set(b.subjects.map((s) => s.subjectId).filter((id) => electiveIds.has(id)));
        const want = new Set(r.electives);
        const add = [...want].filter((id) => !had.has(id));
        const remove = [...had].filter((id) => !want.has(id));
        if (!changed.length && !streamChanged && !add.length && !remove.length) continue;
        changedStudents++;

        if (changed.length || streamChanged) await tx.student.update({ where: { id: r.id }, data: { ...data, streamId: r.streamId } });
        if (changed.length) await audit(user.id, "UPDATE", "Student", r.id, { changed, via: "bulk edit" }, tx);
        if (streamChanged) {
          await tx.enrollment.upsert({
            where: { studentId_academicYearId: { studentId: r.id, academicYearId: year.id } },
            update: { streamId: r.streamId },
            create: { studentId: r.id, academicYearId: year.id, classId, streamId: r.streamId },
          });
          await audit(user.id, "TRANSFER_STREAM", "Student", r.id, { from: b.streamId, to: r.streamId, reason: "bulk edit" }, tx);
        }
        if (add.length || remove.length) {
          if (remove.length) await tx.studentSubject.deleteMany({ where: { studentId: r.id, academicYearId: year.id, subjectId: { in: remove } } });
          if (add.length) await tx.studentSubject.createMany({ data: add.map((subjectId) => ({ studentId: r.id, subjectId, academicYearId: year.id })), skipDuplicates: true });
          await audit(user.id, "SET_SUBJECTS", "Student", r.id, { added: add, removed: remove, via: "bulk edit" }, tx);
        }
      }
      return { changedStudents, created: [...new Set(created)] };
    }, { timeout: 60_000 });
    const added = n.created.length ? ` New combination${n.created.length === 1 ? "" : "s"} added: ${n.created.join(", ")}.` : "";
    return { ok: true, message: n.changedStudents ? `Saved changes for ${n.changedStudents} student${n.changedStudents === 1 ? "" : "s"}.${added}` : "No changes to save." };
  },
);

/** Students → Photos: set one student's passport photo (already resized in the browser). The replaced photo file is removed. */
export const setStudentPhoto = action(
  { permission: "students.manage", schema: z.object({ id: zs.id() }) },
  async ({ id }, user, fd) => {
    const photo = fileFrom(fd, "photo");
    if (!photo) throw new UserError("Choose a photo.");
    const before = await prisma.student.findUniqueOrThrow({ where: { id }, select: { photoFileId: true, admissionNo: true } });
    const saved = await saveUpload(photo, "STUDENT_PHOTO", user.id, { imagesOnly: true });
    await prisma.$transaction(async (tx) => {
      await tx.student.update({ where: { id }, data: { photoFileId: saved.id } });
      if (before.photoFileId) await tx.storedFile.deleteMany({ where: { id: before.photoFileId } });
      await audit(user.id, "SET_PHOTO", "Student", id, { replaced: !!before.photoFileId }, tx);
    });
    return { ok: true, message: `Photo saved for ${before.admissionNo}.`, data: { fileId: saved.id } };
  },
);

export const removeStudentPhoto = action(
  { permission: "students.manage", schema: z.object({ id: zs.id() }) },
  async ({ id }, user) => {
    await prisma.$transaction(async (tx) => {
      const s = await tx.student.findUniqueOrThrow({ where: { id }, select: { photoFileId: true } });
      if (!s.photoFileId) return;
      await tx.student.update({ where: { id }, data: { photoFileId: null } });
      await tx.storedFile.deleteMany({ where: { id: s.photoFileId } });
      await audit(user.id, "REMOVE_PHOTO", "Student", id, {}, tx);
    });
    return { ok: true, message: "Photo removed." };
  },
);

/** A student's own signature (drawn on the pad or a photo of it on paper, paper removed in the browser) — printed on the ID card. */
export const setStudentSignature = action(
  { permission: "students.manage", schema: z.object({ id: zs.id(), next: zs.optStr(400) }) },
  async ({ id, next }, user, fd) => {
    const file = fileFrom(fd, "signature");
    if (!file) throw new UserError("Sign in the box (or upload a photo of the signature), then press Use this signature.");
    if (file.size > 600 * 1024) throw new UserError("The signature image is too large. Try again with a closer photo.");
    const before = await prisma.student.findUniqueOrThrow({ where: { id }, select: { signatureFileId: true, firstName: true, lastName: true } });
    const saved = await saveUpload(file, "STUDENT_SIGNATURE", user.id, { imagesOnly: true });
    await prisma.$transaction(async (tx) => {
      await tx.student.update({ where: { id }, data: { signatureFileId: saved.id } });
      if (before.signatureFileId) await tx.storedFile.deleteMany({ where: { id: before.signatureFileId } });
      await audit(user.id, "SET_STUDENT_SIGNATURE", "Student", id, { replaced: !!before.signatureFileId }, tx);
    });
    const go = next && next.startsWith("/students/signatures") ? next : undefined; // only within the Signatures page
    return { ok: true, message: `Signature saved for ${before.firstName} ${before.lastName}.`, ...(go ? { redirect: go } : {}) };
  },
);

export const removeStudentSignature = action(
  { permission: "students.manage", schema: z.object({ id: zs.id() }) },
  async ({ id }, user) => {
    await prisma.$transaction(async (tx) => {
      const s = await tx.student.findUniqueOrThrow({ where: { id }, select: { signatureFileId: true } });
      if (!s.signatureFileId) return;
      await tx.student.update({ where: { id }, data: { signatureFileId: null } });
      await tx.storedFile.deleteMany({ where: { id: s.signatureFileId } });
      await audit(user.id, "REMOVE_STUDENT_SIGNATURE", "Student", id, {}, tx);
    });
    return { ok: true, message: "Signature removed." };
  },
);

/**
 * Report a student's ID card lost or damaged: the current card is cancelled at once (its QR code then scans "not valid"),
 * and the next print is a replacement with a new code and today's date of issue.
 */
export const reportIdCardProblem = action(
  { permission: "students.manage", schema: z.object({ id: zs.id(), reason: z.enum(["LOST", "DAMAGED"]), note: zs.optStr(200) }) },
  async ({ id, reason, note }, user) => {
    const card = await prisma.idCardIssue.findFirst({ where: { studentId: id, cancelledAt: null }, orderBy: { firstIssuedAt: "desc" } });
    if (!card) throw new UserError("This student has no ID card printed yet — just print one.");
    await prisma.$transaction(async (tx) => {
      await tx.idCardIssue.update({ where: { id: card.id }, data: { cancelledAt: new Date(), cancelReason: reason, cancelNote: note ?? null } });
      await audit(user.id, "ID_CARD_" + reason, "Student", id, { cardId: card.id, note: note ?? null }, tx);
    });
    return { ok: true, message: `The old card is cancelled (${reason === "LOST" ? "lost" : "damaged"}) — its QR code no longer verifies. Print the replacement now with "ID card".` };
  },
);

/** Data check: give every active student with no subjects this year their class's default subjects (O-Level compulsory; A-Level from the combination). */
export const fixMissingSubjects = action(
  { permission: "students.manage", revalidate: "/students", schema: z.object({}) },
  async (_d, user) => {
    const year = await currentYearOrThrow(prisma);
    const list = await prisma.student.findMany({ where: { status: "ACTIVE", subjects: { none: { academicYearId: year.id } } }, select: { id: true, classId: true, combinationId: true } });
    let fixed = 0, skipped = 0;
    await prisma.$transaction(async (tx) => {
      for (const s of list) {
        const ids = await defaultSubjectIds(tx, s.classId, s.combinationId);
        if (!ids.length) { skipped++; continue; }
        await tx.studentSubject.createMany({ data: ids.map((subjectId) => ({ studentId: s.id, subjectId, academicYearId: year.id })), skipDuplicates: true });
        fixed++;
      }
      await audit(user.id, "DATA_FIX_SUBJECTS", "Student", null, { fixed, skipped, year: year.name }, tx);
    }, { timeout: 60_000 });
    return { ok: true, message: `${fixed} student(s) given their class's default subjects.${skipped ? ` ${skipped} A-Level student(s) need a combination first.` : ""} Add electives in Bulk edit.` };
  },
);

/** Data check: set each S5–S6 student's combination from the subjects they take (new combinations are added), stream to match. */
export const fixCombinationsFromSubjects = action(
  { permission: "students.manage", revalidate: "/students", schema: z.object({}) },
  async (_d, user) => {
    const year = await currentYearOrThrow(prisma);
    const out = await prisma.$transaction(async (tx) => {
      const list = await combinationMismatches(tx, year.id);
      const cache = await loadComboCache(tx);
      const created = new Set<string>();
      let moved = 0;
      for (const s of list) {
        const c = await combinationFromSubjects(tx, s.subjectIds, { currentId: s.combinationId, userId: user.id, cache });
        if (!c.id) continue;
        if (c.created) created.add(c.code!);
        await tx.student.update({ where: { id: s.id }, data: { combinationId: c.id } });
        await audit(user.id, "UPDATE", "Student", s.id, { changed: ["combinationId"], from: s.from, to: c.code, via: "data check: combination from subjects" }, tx);
        const to = await streamForCombination(tx, s.classId, c.id, s.streamId);
        if (await moveToStream(tx, { studentId: s.id, fromStreamId: s.streamId, toStreamId: to, classId: s.classId, academicYearId: year.id, userId: user.id, reason: "combination category" })) moved++;
      }
      return { fixed: list.length, created: [...created], moved };
    }, { timeout: 60_000 });
    return { ok: true, message: `${out.fixed} combination${out.fixed === 1 ? "" : "s"} set from the subjects.${out.created.length ? ` New: ${out.created.join(", ")}.` : ""}${out.moved ? ` ${out.moved} moved to the matching stream.` : ""}` };
  },
);

/** Data check: create this year's enrolment record (class and stream) for active students who have none. */
export const fixMissingEnrollments = action(
  { permission: "students.manage", revalidate: "/students", schema: z.object({}) },
  async (_d, user) => {
    const year = await currentYearOrThrow(prisma);
    const list = await prisma.student.findMany({ where: { status: "ACTIVE", enrollments: { none: { academicYearId: year.id } } }, select: { id: true, classId: true, streamId: true } });
    if (list.length) await prisma.enrollment.createMany({ data: list.map((s) => ({ studentId: s.id, academicYearId: year.id, classId: s.classId, streamId: s.streamId })), skipDuplicates: true });
    await audit(user.id, "DATA_FIX_ENROLMENTS", "Student", null, { created: list.length, year: year.name });
    return { ok: true, message: `${list.length} enrolment record(s) created for ${year.name}.` };
  },
);

/** Students → Manage → Parent contacts: main parent's name, phone, email for a whole class (JSON rows, only changed ones). */
export const saveParentContacts = action(
  { permission: "guardians.manage", revalidate: "/students", schema: z.object({ rows: z.string().max(1_000_000) }) },
  async ({ rows: raw }, user) => {
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { throw new UserError("Could not read the changes. Reload the page and try again."); }
    const rows = z.array(contactRowSchema).max(1000).parse(parsed);
    if (!rows.length) return { ok: true, message: "No changes to save." };
    const { updated, added } = await saveContacts(rows, user.id);
    return { ok: true, message: `Saved: ${updated} parent${updated === 1 ? "" : "s"} updated${added ? `, ${added} added` : ""}.` };
  },
);
