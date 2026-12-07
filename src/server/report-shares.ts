import "server-only";
import { prisma } from "@/lib/db";
import { newToken } from "@/lib/report-verify";
import { SHARE_TEMPLATES, cardFileName, shareExpired, shareExpiry, shareMessage, shareUrl } from "@/lib/report-share";
import { studentName } from "@/lib/utils";
import { greetName } from "@/lib/whatsapp";
import { siteUrl } from "./reports/verify";
import { renderReportCards } from "./reports/report-card";
import { ensureFreshResults } from "./exams/approval";
import { sendMessage } from "./messaging";
import { getSchool } from "./school";
import { MAIN_PARENT_ORDER } from "./parent-contacts";

/**
 * One private link per learner × exam (created when first needed). A link that has expired is given a new
 * expiry date when the card is sent again; the token stays the same, so a link already sent keeps working.
 */
export async function ensureShares(examId: string, studentIds: string[]) {
  if (!studentIds.length) return new Map<string, { token: string; expiresAt: Date }>();
  const have = await prisma.reportCardShare.findMany({ where: { examId, studentId: { in: studentIds } } });
  const known = new Set(have.map((h) => h.studentId));
  const missing = studentIds.filter((id) => !known.has(id));
  if (missing.length) {
    await prisma.reportCardShare.createMany({ data: missing.map((studentId) => ({ studentId, examId, token: newToken(), expiresAt: shareExpiry() })), skipDuplicates: true });
  }
  const expired = have.filter((h) => shareExpired(h.expiresAt)).map((h) => h.id);
  if (expired.length) await prisma.reportCardShare.updateMany({ where: { id: { in: expired } }, data: { expiresAt: shareExpiry() } });
  const all = await prisma.reportCardShare.findMany({ where: { examId, studentId: { in: studentIds } }, select: { studentId: true, token: true, expiresAt: true } });
  return new Map(all.map((a) => [a.studentId, { token: a.token, expiresAt: a.expiresAt }]));
}

/** Learners with results in the exam (class or stream), their main parent and what has been sent so far. */
export async function sendList(examId: string, where: { classId?: string | null; streamId?: string | null }) {
  const results = await prisma.examResult.findMany({
    where: { examId, ...(where.streamId ? { streamId: where.streamId } : where.classId ? { classId: where.classId } : {}) },
    select: { studentId: true },
  });
  const ids = results.map((r) => r.studentId);
  const [students, shares] = await Promise.all([
    prisma.student.findMany({
      where: { id: { in: ids }, status: { not: "DELETED" } },
      select: {
        id: true, firstName: true, lastName: true, otherNames: true, admissionNo: true,
        schoolClass: { select: { code: true, order: true } }, stream: { select: { name: true } },
        guardians: { orderBy: MAIN_PARENT_ORDER, take: 1, select: { relationship: true, guardian: { select: { id: true, fullName: true, phone: true, email: true } } } },
      },
      orderBy: [{ schoolClass: { order: "asc" } }, { stream: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.reportCardShare.findMany({ where: { examId, studentId: { in: ids } } }),
  ]);
  const shareOf = new Map(shares.map((s) => [s.studentId, s]));
  return students.map((s) => {
    const g = s.guardians[0]?.guardian ?? null;
    const sh = shareOf.get(s.id) ?? null;
    return {
      studentId: s.id, name: studentName(s), first: s.firstName, admissionNo: s.admissionNo, cls: `${s.schoolClass.code} ${s.stream.name}`,
      parent: g ? { name: g.fullName, phone: g.phone || null, email: g.email || null, relationship: s.guardians[0].relationship } : null,
      share: sh ? { token: sh.token, emailTo: sh.emailTo, emailStatus: sh.emailStatus, emailError: sh.emailError, emailedAt: sh.emailedAt, openedCount: sh.openedCount, lastOpenedAt: sh.lastOpenedAt } : null,
    };
  });
}
export type SendRow = Awaited<ReturnType<typeof sendList>>[number];

export function examLabel(exam: { name: string; term: { name: string; academicYear: { name: string } } }) {
  return exam.name.includes(exam.term.academicYear.name) ? exam.name : `${exam.name}, ${exam.term.name} ${exam.term.academicYear.name}`;
}

/**
 * Email each learner's card (PDF attached + the private link) to the main parent. Learners whose parent has no email
 * are skipped (reported back). Each outcome is saved on the share and in the message log.
 */
export async function emailCards(examId: string, studentIds: string[], user: { id: string; fullName: string }) {
  const exam = await prisma.exam.findUniqueOrThrow({ where: { id: examId }, include: { term: { include: { academicYear: true } } } });
  await ensureFreshResults(examId);
  const [school, shares, students] = await Promise.all([
    getSchool(),
    ensureShares(examId, studentIds),
    prisma.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, firstName: true, lastName: true, otherNames: true, schoolClass: { select: { code: true } }, stream: { select: { name: true } },
        guardians: { orderBy: MAIN_PARENT_ORDER, take: 1, select: { guardian: { select: { fullName: true, email: true } } } } },
    }),
  ]);
  const label = examLabel(exam);
  const out: { studentId: string; status: "SENT" | "FAILED" | "NOT_CONFIGURED" | "NO_EMAIL" | "NO_RESULT"; error?: string }[] = [];
  for (const st of students) {
    const g = st.guardians[0]?.guardian;
    const share = shares.get(st.id);
    if (!g?.email || !share) { out.push({ studentId: st.id, status: "NO_EMAIL" }); continue; }
    const { buffer, count } = await renderReportCards(examId, [st.id], user.fullName);
    if (!count) { out.push({ studentId: st.id, status: "NO_RESULT" }); continue; }
    const vars = { parent: greetName(g.fullName), student: studentName(st), first: st.firstName, class: `${st.schoolClass.code} ${st.stream.name}`, exam: label, school: school.name, link: shareUrl(siteUrl(), share.token) };
    const msg = await sendMessage({
      channel: "EMAIL", to: g.email, toName: g.fullName, category: "EXAM", userId: user.id,
      subject: shareMessage(SHARE_TEMPLATES.emailSubject, vars), body: shareMessage(SHARE_TEMPLATES.emailBody, vars),
      attachments: [{ filename: cardFileName(vars.student, label), content: buffer, contentType: "application/pdf" }],
    });
    const status = msg.status as "SENT" | "FAILED" | "NOT_CONFIGURED";
    await prisma.reportCardShare.update({
      where: { studentId_examId: { studentId: st.id, examId } },
      data: { emailTo: g.email, emailStatus: status, emailError: msg.error ?? null, emailedAt: new Date() },
    });
    out.push({ studentId: st.id, status, ...(msg.error ? { error: msg.error } : {}) });
  }
  return out;
}
