import "server-only";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { newToken, verifyUrl, type CardSnapshot } from "@/lib/report-verify";
import { kampalaToday } from "@/lib/register";

/** The site address in QR codes: APP_URL (set on the hosting), else Vercel's production address, else local. */
export const siteUrl = () =>
  process.env.APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

/** Tokens for these students' cards for this exam (created the first time a card is printed; stable afterwards). */
export async function issueTokens(examId: string, studentIds: string[]): Promise<Map<string, string>> {
  if (!studentIds.length) return new Map();
  const existing = await prisma.reportCardIssue.findMany({ where: { examId, studentId: { in: studentIds } }, select: { studentId: true, token: true } });
  const have = new Set(existing.map((e) => e.studentId));
  const missing = studentIds.filter((id) => !have.has(id));
  if (missing.length) {
    await prisma.reportCardIssue.createMany({ data: missing.map((studentId) => ({ studentId, examId, token: newToken(), timesIssued: 0 })), skipDuplicates: true });
  }
  const all = missing.length ? await prisma.reportCardIssue.findMany({ where: { examId, studentId: { in: studentIds } }, select: { studentId: true, token: true } }) : existing;
  return new Map(all.map((e) => [e.studentId, e.token]));
}

/** QR code image (PNG) for a card's token. */
export async function qrPng(token: string): Promise<Buffer> {
  return QRCode.toBuffer(verifyUrl(siteUrl(), token), { errorCorrectionLevel: "M", margin: 0, width: 300, color: { dark: "#000000", light: "#ffffff" } });
}

/** Records what was printed (the official copy shown when the QR code is scanned). */
export async function recordIssues(examId: string, snapshots: Map<string, CardSnapshot>) {
  if (!snapshots.size) return;
  const now = new Date();
  await prisma.$transaction([...snapshots].map(([studentId, snapshot]) =>
    prisma.reportCardIssue.update({
      where: { studentId_examId: { studentId, examId } },
      data: { snapshot: snapshot as object, lastIssuedAt: now, timesIssued: { increment: 1 } },
    })));
}

/**
 * The current (not cancelled) ID card of each student — created the first time it is printed, or after the previous card
 * was reported lost / damaged (replacement: new token, new date of issue). Validity is fixed when the card is created.
 */
export async function issueIdTokens(students: { id: string; validUntil: Date }[]): Promise<Map<string, { token: string; issuedAt: Date; validUntil: Date }>> {
  if (!students.length) return new Map();
  const ids = students.map((s) => s.id);
  // An expired card is not reprinted with its old dates: cancel it (reason EXPIRED) so a new card with a new QR code is issued.
  const today = new Date(`${kampalaToday()}T00:00:00Z`);
  await prisma.idCardIssue.updateMany({ where: { studentId: { in: ids }, cancelledAt: null, timesIssued: { gt: 0 }, validUntil: { lt: today } }, data: { cancelledAt: new Date(), cancelReason: "EXPIRED" } });
  const active = await prisma.idCardIssue.findMany({ where: { studentId: { in: ids }, cancelledAt: null }, orderBy: { firstIssuedAt: "desc" } });
  const have = new Set(active.map((a) => a.studentId));
  const missing = students.filter((s) => !have.has(s.id));
  if (missing.length) await prisma.idCardIssue.createMany({ data: missing.map((s) => ({ studentId: s.id, token: newToken(), validUntil: s.validUntil })) });
  // Cards printed before validity was recorded: fix it now.
  const noValidity = active.filter((a) => !a.validUntil);
  for (const a of noValidity) await prisma.idCardIssue.update({ where: { id: a.id }, data: { validUntil: students.find((s) => s.id === a.studentId)!.validUntil } });
  const all = await prisma.idCardIssue.findMany({ where: { studentId: { in: ids }, cancelledAt: null }, orderBy: { firstIssuedAt: "desc" } });
  const out = new Map<string, { token: string; issuedAt: Date; validUntil: Date }>();
  for (const a of all) if (!out.has(a.studentId)) out.set(a.studentId, { token: a.token, issuedAt: a.firstIssuedAt, validUntil: a.validUntil! });
  return out;
}

/** Marks these students' current ID cards as printed now. */
export async function recordIdIssues(studentIds: string[]) {
  if (!studentIds.length) return;
  await prisma.idCardIssue.updateMany({ where: { studentId: { in: studentIds }, cancelledAt: null }, data: { lastIssuedAt: new Date(), timesIssued: { increment: 1 } } });
}

/** Current (not cancelled) staff ID card of each staff member — created at first print or after a lost/damaged report. */
export async function issueStaffIdTokens(staff: { id: string; validUntil: Date }[]): Promise<Map<string, { token: string; issuedAt: Date; validUntil: Date }>> {
  if (!staff.length) return new Map();
  const ids = staff.map((s) => s.id);
  const today = new Date(`${kampalaToday()}T00:00:00Z`);
  await prisma.staffIdCard.updateMany({ where: { staffId: { in: ids }, cancelledAt: null, timesIssued: { gt: 0 }, validUntil: { lt: today } }, data: { cancelledAt: new Date(), cancelReason: "EXPIRED" } });
  const active = await prisma.staffIdCard.findMany({ where: { staffId: { in: ids }, cancelledAt: null } });
  const have = new Set(active.map((a) => a.staffId));
  const missing = staff.filter((s) => !have.has(s.id));
  if (missing.length) await prisma.staffIdCard.createMany({ data: missing.map((s) => ({ staffId: s.id, token: newToken(), validUntil: s.validUntil })) });
  const all = await prisma.staffIdCard.findMany({ where: { staffId: { in: ids }, cancelledAt: null }, orderBy: { firstIssuedAt: "desc" } });
  const out = new Map<string, { token: string; issuedAt: Date; validUntil: Date }>();
  for (const a of all) if (!out.has(a.staffId)) out.set(a.staffId, { token: a.token, issuedAt: a.firstIssuedAt, validUntil: a.validUntil ?? staff.find((s) => s.id === a.staffId)!.validUntil });
  return out;
}

export async function recordStaffIdIssues(staffIds: string[]) {
  if (!staffIds.length) return;
  await prisma.staffIdCard.updateMany({ where: { staffId: { in: staffIds }, cancelledAt: null }, data: { lastIssuedAt: new Date(), timesIssued: { increment: 1 } } });
}
