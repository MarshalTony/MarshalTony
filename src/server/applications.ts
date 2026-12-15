import "server-only";
import { z } from "zod";
import { prisma, type Tx } from "@/lib/db";
import { zs, UserError } from "./action";
import { nextNumber } from "./counters";
import { registerStudent } from "./students";
import { audit } from "./audit";
import { PLE_AGGREGATE, applicationsAccepting, entryYearFor, formatReference } from "@/lib/applications";
import { kampalaToday } from "@/lib/register";

/** What the public form may send (files are checked separately). */
export const applicationSchema = z.object({
  classCode: z.enum(["S1", "S5"], { errorMap: () => ({ message: "Choose Senior One or Senior Five" }) }),
  combinationId: zs.optId(),
  residence: z.enum(["DAY", "BOARDING"]),
  lastName: zs.str(60), firstName: zs.str(60), otherNames: zs.optStr(60),
  gender: z.enum(["MALE", "FEMALE"], { errorMap: () => ({ message: "Choose the sex" }) }),
  dateOfBirth: zs.date(),
  nationality: zs.optStr(40), religion: zs.optStr(40), linNumber: zs.optStr(30), homeAddress: zs.optStr(200),
  homeCountry: zs.optStr(80), homeDistrict: zs.optStr(80), homeCounty: zs.optStr(80), homeSubCounty: zs.optStr(80), homeParish: zs.optStr(80), homeVillage: zs.optStr(80), homeVillageId: zs.optInt(),
  previousSchool: zs.str(120),
  examIndexNo: zs.optStr(30), examYear: zs.optInt(), examAggregate: zs.optInt(), examResults: zs.optStr(300),
  medicalInfo: zs.optStr(500),
  guardianName: zs.str(120), guardianRelationship: zs.str(30), guardianPhone: zs.phone(), guardianAltPhone: zs.optPhone(),
  guardianEmail: zs.email(), guardianOccupation: zs.optStr(80),
  website: z.string().optional(), // honeypot: people never see it; robots fill it
}).superRefine((v, ctx) => {
  if (v.classCode === "S5" && !v.combinationId) ctx.addIssue({ code: "custom", path: ["combinationId"], message: "Choose the subject combination wanted" });
  if (v.classCode === "S1" && v.examAggregate != null && (v.examAggregate < PLE_AGGREGATE.min || v.examAggregate > PLE_AGGREGATE.max))
    ctx.addIssue({ code: "custom", path: ["examAggregate"], message: `PLE aggregate must be between ${PLE_AGGREGATE.min} and ${PLE_AGGREGATE.max}` });
  const age = new Date().getUTCFullYear() - v.dateOfBirth.getUTCFullYear();
  if (age < 8 || age > 30) ctx.addIssue({ code: "custom", path: ["dateOfBirth"], message: "Check the date of birth" });
});

export async function applicationSettings() {
  const s = await prisma.schoolSetting.findUnique({ where: { id: 1 }, select: { applicationsOpen: true, applicationsYear: true, applicationsCloseOn: true, applicationsNote: true } });
  const settings = s ?? { applicationsOpen: false, applicationsYear: null, applicationsCloseOn: null, applicationsNote: null };
  return { ...settings, accepting: applicationsAccepting(settings, kampalaToday()), entryYear: entryYearFor(settings.applicationsYear, new Date()) };
}

export async function entryClasses() {
  return prisma.schoolClass.findMany({ where: { code: { in: ["S1", "S5"] }, isActive: true }, orderBy: { order: "asc" }, select: { id: true, code: true, name: true } });
}

/** Saves a new application with the next reference number for its entry year. */
export async function createApplication(tx: Tx, data: Omit<Parameters<Tx["admissionApplication"]["create"]>[0]["data"], "reference"> & { entryYear: number }) {
  const n = await nextNumber(tx, `APP-${data.entryYear}`);
  return tx.admissionApplication.create({ data: { ...data, reference: formatReference(data.entryYear, n) } as never });
}

/** Admit: registers the student (class, chosen stream, entry year's enrolment when it exists), keeps the photo, links the application. */
export async function admitApplication(tx: Tx, id: string, streamId: string, userId: string, admissionNo?: string | null) {
  const app = await tx.admissionApplication.findUniqueOrThrow({ where: { id } });
  if (app.studentId) throw new UserError("This applicant has already been admitted.");
  const year = (await tx.academicYear.findMany()).find((y) => y.startDate.getUTCFullYear() === app.entryYear || y.name.includes(String(app.entryYear)));
  if (app.photoFileId) await tx.storedFile.update({ where: { id: app.photoFileId }, data: { category: "STUDENT_PHOTO" } });
  const student = await registerStudent(tx, {
    data: {
      admissionNo: admissionNo ?? null, firstName: app.firstName, lastName: app.lastName, otherNames: app.otherNames, gender: app.gender,
      dateOfBirth: app.dateOfBirth, admissionDate: new Date(`${kampalaToday()}T00:00:00Z`), classId: app.classId, streamId,
      residence: app.residence, combinationId: app.combinationId, nationality: app.nationality ?? "Ugandan", religion: app.religion,
      homeAddress: app.homeAddress, homeCountry: app.homeCountry, homeDistrict: app.homeDistrict, homeCounty: app.homeCounty, homeSubCounty: app.homeSubCounty,
      homeParish: app.homeParish, homeVillage: app.homeVillage, homeVillageId: app.homeVillageId, previousSchool: app.previousSchool, medicalInfo: app.medicalInfo, linNumber: app.linNumber,
      priorExamIndexNo: app.examIndexNo, priorExamYear: app.examYear,
      emergencyContactName: app.guardianName, emergencyContactPhone: app.guardianPhone, photoFileId: app.photoFileId,
    },
    guardian: { name: app.guardianName, phone: app.guardianPhone, email: app.guardianEmail, relationship: app.guardianRelationship, occupation: app.guardianOccupation },
    userId,
    academicYearId: year?.id,
    admissionNoYear: app.entryYear,
  });
  await tx.admissionApplication.update({ where: { id }, data: { status: "ADMITTED", studentId: student.id, decidedAt: new Date(), decidedById: userId } });
  await audit(userId, "ADMIT_APPLICATION", "AdmissionApplication", id, { reference: app.reference, studentId: student.id, admissionNo: student.admissionNo }, tx);
  return student;
}
