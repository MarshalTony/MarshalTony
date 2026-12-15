"use server";
import { prisma } from "@/lib/db";
import { describeError, formToObject, UserError, type ActionResult } from "../action";
import { applicationSchema, applicationSettings, createApplication, entryClasses } from "../applications";
import { saveUpload } from "../storage";
import { clientInfo } from "../request";
import { audit } from "../audit";
import { UPLOAD_LIMIT } from "@/lib/applications";
import { normalizeHome } from "@/lib/home-location";

/** Public: a parent submits an online application (no sign-in). */
export async function submitApplicationAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const settings = await applicationSettings();
    if (!settings.accepting) throw new UserError("Applications are closed at the moment.");
    const v = applicationSchema.parse(formToObject(fd));
    if (v.website) return { ok: true, redirect: "/apply/done" }; // robot: pretend it worked, save nothing
    const { ip } = await clientInfo();
    const since = new Date(Date.now() - 60 * 60 * 1000);
    if (ip && (await prisma.admissionApplication.count({ where: { ip, createdAt: { gte: since } } })) >= 6)
      throw new UserError("Too many applications from this connection in the last hour. Please try again later or call the school.");
    const cls = (await entryClasses()).find((c) => c.code === v.classCode);
    if (!cls) throw new UserError("That class is not taking applications.");
    if (v.classCode === "S5" && !(await prisma.subjectCombination.findFirst({ where: { id: v.combinationId!, isActive: true } }))) throw new UserError("Choose one of the listed combinations.");
    const dup = await prisma.admissionApplication.findFirst({
      where: { entryYear: settings.entryYear, classId: cls.id, dateOfBirth: v.dateOfBirth, lastName: { equals: v.lastName, mode: "insensitive" }, firstName: { equals: v.firstName, mode: "insensitive" }, status: { not: "WITHDRAWN" } },
      select: { reference: true },
    });
    if (dup) throw new UserError(`An application for ${v.firstName} ${v.lastName} has already been received (${dup.reference}). The school will call you.`);

    // Files: photo and results slip are required, last report optional. Images arrive already shrunk by the browser.
    const file = (k: string) => { const f = fd.get(k); return f instanceof File && f.size > 0 ? f : null; };
    const photo = file("photo"), slip = file("resultSlip"), report = file("report");
    if (!photo) throw new UserError("Add a passport photo of the child.");
    if (!slip) throw new UserError(`Add the ${v.classCode === "S1" ? "PLE" : "UCE"} results slip (photo or PDF).`);
    const files = [photo, slip, report].filter((f): f is File => !!f);
    if (files.some((f) => f.type === "application/pdf" && f.size > UPLOAD_LIMIT.pdfBytes)) throw new UserError("A PDF is too large (max 1.2 MB) — take a photo of the page instead.");
    if (files.reduce((a, f) => a + f.size, 0) > UPLOAD_LIMIT.totalBytes) throw new UserError("The files are too large together — use photos instead of PDFs.");
    const [photoF, slipF, reportF] = await Promise.all([
      saveUpload(photo, "APPLICATION", null, { imagesOnly: true }), saveUpload(slip, "APPLICATION", null), report ? saveUpload(report, "APPLICATION", null) : Promise.resolve(null),
    ]);

    const app = await prisma.$transaction((tx) => createApplication(tx, {
      entryYear: settings.entryYear, classId: cls.id, combinationId: v.classCode === "S5" ? v.combinationId : null, residence: v.residence,
      lastName: v.lastName, firstName: v.firstName, otherNames: v.otherNames, gender: v.gender, dateOfBirth: v.dateOfBirth,
      nationality: v.nationality, religion: v.religion, linNumber: v.linNumber, homeAddress: v.homeAddress, ...normalizeHome(v), previousSchool: v.previousSchool,
      examIndexNo: v.examIndexNo, examYear: v.examYear ?? null, examAggregate: v.classCode === "S1" ? v.examAggregate ?? null : null, examResults: v.examResults,
      medicalInfo: v.medicalInfo, guardianName: v.guardianName, guardianRelationship: v.guardianRelationship, guardianPhone: v.guardianPhone,
      guardianAltPhone: v.guardianAltPhone, guardianEmail: v.guardianEmail, guardianOccupation: v.guardianOccupation,
      photoFileId: photoF.id, resultSlipFileId: slipF.id, reportFileId: reportF?.id ?? null, ip: ip ?? null,
    }));
    await audit(null, "APPLY_ONLINE", "AdmissionApplication", app.id, { reference: app.reference, class: v.classCode });
    return { ok: true, redirect: `/apply/done?ref=${encodeURIComponent(app.reference)}` };
  } catch (e) {
    return describeError(e);
  }
}
