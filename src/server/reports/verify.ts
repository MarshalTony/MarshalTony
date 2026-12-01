import "server-only";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { newToken, verifyUrl, type CardSnapshot } from "@/lib/report-verify";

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

/** ID card tokens, one per student (created the first time the card is printed; stable afterwards). */
export async function issueIdTokens(studentIds: string[]): Promise<Map<string, string>> {
  if (!studentIds.length) return new Map();
  await prisma.idCardIssue.createMany({ data: studentIds.map((studentId) => ({ studentId, token: newToken() })), skipDuplicates: true });
  const all = await prisma.idCardIssue.findMany({ where: { studentId: { in: studentIds } }, select: { studentId: true, token: true } });
  return new Map(all.map((e) => [e.studentId, e.token]));
}

/** Marks these students' ID cards as printed now. */
export async function recordIdIssues(studentIds: string[]) {
  if (!studentIds.length) return;
  await prisma.idCardIssue.updateMany({ where: { studentId: { in: studentIds } }, data: { lastIssuedAt: new Date(), timesIssued: { increment: 1 } } });
}
