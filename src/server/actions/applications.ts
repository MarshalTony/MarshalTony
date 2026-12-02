"use server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { action, zs, UserError } from "../action";
import { audit } from "../audit";
import { admitApplication } from "../applications";
import { kampalaDateTime } from "@/lib/applications";
import { appDecisionField } from "../schemas";

const REVAL = ["/students/applications", "/apply"];

export const saveApplicationSettings = action(
  { permission: "students.manage", revalidate: REVAL, schema: z.object({ applicationsOpen: zs.bool(), applicationsYear: zs.optInt(), applicationsCloseOn: zs.optDate(), applicationsNote: zs.optStr(600) }) },
  async (d, user) => {
    if (d.applicationsYear != null && (d.applicationsYear < 2020 || d.applicationsYear > 2100)) throw new UserError("Enter the entry year, e.g. 2027.");
    await prisma.schoolSetting.update({ where: { id: 1 }, data: { ...d, applicationsYear: d.applicationsYear ?? null } });
    await audit(user.id, "SET_APPLICATIONS", "SchoolSetting", "1", d);
    return { ok: true, message: d.applicationsOpen ? "Online applications are open." : "Online applications are closed." };
  },
);

export const inviteApplicant = action(
  { permission: "students.manage", revalidate: REVAL, schema: z.object({ id: zs.id(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"), time: z.string().regex(/^\d{2}:\d{2}$/).optional(), interviewNote: zs.optStr(300) }) },
  async ({ id, date, time, interviewNote }, user) => {
    const app = await prisma.admissionApplication.findUniqueOrThrow({ where: { id } });
    if (app.status === "ADMITTED") throw new UserError("Already admitted.");
    const interviewAt = kampalaDateTime(date, time ?? "09:00");
    await prisma.admissionApplication.update({ where: { id }, data: { status: "INVITED", interviewAt, interviewNote } });
    await audit(user.id, "INVITE_APPLICANT", "AdmissionApplication", id, { reference: app.reference, interviewAt });
    return { ok: true, message: `Invited — call ${app.guardianName} on ${app.guardianPhone} to tell them.` };
  },
);

export const decideApplication = action(
  { permission: "students.manage", revalidate: REVAL, schema: z.object({ id: zs.id(), status: appDecisionField, officeNote: zs.optStr(600) }) },
  async ({ id, status, officeNote }, user) => {
    const app = await prisma.admissionApplication.findUniqueOrThrow({ where: { id } });
    if (app.status === "ADMITTED") throw new UserError("Already admitted — the student record exists. Change the student's status instead.");
    await prisma.admissionApplication.update({ where: { id }, data: { status, officeNote: officeNote ?? app.officeNote, decidedAt: new Date(), decidedById: user.id } });
    await audit(user.id, "DECIDE_APPLICATION", "AdmissionApplication", id, { reference: app.reference, status });
    return { ok: true, message: "Saved." };
  },
);

export const saveApplicationNote = action(
  { permission: "students.manage", revalidate: REVAL, schema: z.object({ id: zs.id(), officeNote: zs.optStr(600) }) },
  async ({ id, officeNote }, user) => {
    await prisma.admissionApplication.update({ where: { id }, data: { officeNote } });
    await audit(user.id, "NOTE_APPLICATION", "AdmissionApplication", id, {});
    return { ok: true, message: "Note saved." };
  },
);

export const admitApplicant = action(
  { permission: "students.manage", revalidate: [...REVAL, "/students"], schema: z.object({ id: zs.id(), streamId: zs.id(), admissionNo: zs.optStr(30) }) },
  async ({ id, streamId, admissionNo }, user) => {
    const s = await prisma.$transaction((tx) => admitApplication(tx, id, streamId, user.id, admissionNo?.toUpperCase()), { timeout: 30_000 });
    // Server-side redirect: after admitting, this page no longer shows the dialog that would follow a client redirect.
    return { ok: true, message: `Admitted: ${s.admissionNo}.`, serverRedirect: `/students/${s.id}?admitted=1` };
  },
);
