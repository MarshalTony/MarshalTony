import { prisma } from "@/lib/db";
import { isToken } from "@/lib/report-verify";
import { cardFileName, shareExpired } from "@/lib/report-share";
import { studentName } from "@/lib/utils";
import { getSchool } from "@/server/school";
import { renderReportCards } from "@/server/reports/report-card";
import { ensureFreshResults } from "@/server/exams/approval";
import { examLabel } from "@/server/report-shares";
import { pdfResponse } from "@/server/http";
import { audit } from "@/server/audit";
import { getCurrentUser, can } from "@/server/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Friendly page instead of the card (unknown, expired or withdrawn link). */
async function notice(title: string, text: string, status: number) {
  const school = await getSchool();
  const phone = school.phone ? ` <a href="tel:${esc(school.phone.replace(/\s/g, ""))}">${esc(school.phone)}</a>` : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)}</title><style>body{font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;background:#f8fafc;color:#0f172a;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px}
.c{max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;text-align:center}h1{font-size:20px;margin:0 0 8px}p{color:#475569;line-height:1.5}a{color:#1d4ed8}</style></head>
<body><div class="c"><h1>${esc(title)}</h1><p>${esc(text)}</p><p><b>${esc(school.name)}</b>${phone}</p></div></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

/**
 * Public (no sign-in): a parent opens their child's report card from the private link the school sent by email or WhatsApp.
 * The card is made fresh from the system each time, with the same QR code as the printed card.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = isToken(token)
    ? await prisma.reportCardShare.findUnique({ where: { token }, include: { student: { select: { id: true, firstName: true, lastName: true, otherNames: true, status: true } }, exam: { include: { term: { include: { academicYear: true } } } } } })
    : null;
  if (!share) return notice("Link not found", "This report card link is not valid. Please check that the whole link was copied, or contact the school.", 404);
  if (shareExpired(share.expiresAt)) return notice("This link has expired", "Report card links work for a few months. Please contact the school for a new link.", 410);
  if (share.student.status === "DELETED") return notice("Not available", "This report card is no longer available. Please contact the school.", 410);
  await ensureFreshResults(share.examId);
  const { buffer, count } = await renderReportCards(share.examId, [share.studentId], "Copy sent to parent");
  if (!count) return notice("Not available yet", "This report card is not ready. Please contact the school.", 404);
  // Staff checking the link from the send page do not count as the parent opening it.
  const viewer = await getCurrentUser().catch(() => null);
  if (!can(viewer, "reportcards.generate", "communication.send")) {
    await prisma.reportCardShare.update({ where: { id: share.id }, data: { openedCount: { increment: 1 }, lastOpenedAt: new Date() } });
    await audit(null, "OPEN_REPORT_CARD_LINK", "Exam", share.examId, { studentId: share.studentId });
  }
  return pdfResponse(buffer, cardFileName(studentName(share.student), examLabel(share.exam)));
}
