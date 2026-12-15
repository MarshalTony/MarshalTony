import { getCurrentUser, can } from "@/server/auth";
import { renderProgressive } from "@/server/reports/progressive";
import { pdfResponse, friendlyErrors } from "@/server/http";
import { audit } from "@/server/audit";

export const maxDuration = 60;

/** Progressive term report (all exams of the term side by side). ?termId & (classId | streamId | studentId). Staff who print report cards. */
async function handle(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user, "reportcards.generate")) return new Response("Forbidden", { status: 403 });
  const p = Object.fromEntries(new URL(req.url).searchParams);
  if (!p.termId) return new Response("termId required", { status: 400 });
  const r = await renderProgressive({ termId: p.termId, classId: p.classId, streamId: p.streamId, studentId: p.studentId });
  if ("error" in r) return new Response(r.error, { status: 400 });
  await audit(user.id, "PRINT_PROGRESSIVE_REPORT", "Term", p.termId, { count: r.count, classId: p.classId ?? null, streamId: p.streamId ?? null, studentId: p.studentId ?? null });
  return pdfResponse(r.pdf, "progressive-report.pdf");
}

/** A failure (e.g. no grading scale) shows a readable page instead of a broken download. */
export const GET = friendlyErrors(handle);
