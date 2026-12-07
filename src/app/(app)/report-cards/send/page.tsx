import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage, can } from "@/server/auth";
import { getSchool } from "@/server/school";
import { classTree } from "@/server/queries/lookups";
import { channelConfigured } from "@/server/messaging";
import { ensureShares, examLabel, sendList } from "@/server/report-shares";
import { siteUrl } from "@/server/reports/verify";
import { ensureFreshResults } from "@/server/exams/approval";
import { PageHeader, Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ReportCardSender } from "@/components/report-card-sender";
import { sp, type SP } from "@/components/data-table";
import { SHARE_DAYS, shareUrl } from "@/lib/report-share";

export const metadata = { title: "Send report cards to parents" };

/** Exam → class / stream → email each main parent the card (PDF attached) and/or WhatsApp them a private link. */
export default async function SendReportCards({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePage("communication.send");
  const params = await searchParams;
  const examId = sp(params, "examId"), classId = sp(params, "classId"), streamId = sp(params, "streamId");
  const [tree, school, exams] = await Promise.all([
    classTree(),
    getSchool(),
    prisma.exam.findMany({
      where: { results: { some: {} } },
      include: { term: { include: { academicYear: true } }, classes: { select: { classId: true } } },
      orderBy: [{ term: { startDate: "desc" } }, { startDate: "desc" }, { name: "asc" }],
      take: 40,
    }),
  ]);
  const exam = exams.find((e) => e.id === examId) ?? null;
  const classes = exam ? tree.filter((c) => exam.classes.some((x) => x.classId === c.id)) : tree;
  const cls = classes.find((c) => c.id === classId);
  const allowed = can(user, "reportcards.generate");
  const ready = !!exam && !!cls && allowed;
  // Include learners added or marks saved since the results were last made (same as Generate report cards).
  if (ready) await ensureFreshResults(exam!.id);
  const streamName = streamId ? cls?.streams.find((x) => x.id === streamId)?.name ?? null : null;
  const activeHere = ready ? await prisma.student.count({ where: { classId: cls!.id, status: "ACTIVE", ...(streamId ? { streamId } : {}) } }) : 0;
  let rows = ready ? await sendList(exam!.id, { classId: cls!.id, streamId: streamId || null }) : [];
  // Make the private links for this list (once; the same link is reused every time).
  if (ready && rows.some((r) => !r.share)) {
    await ensureShares(exam!.id, rows.filter((r) => !r.share).map((r) => r.studentId));
    rows = await sendList(exam!.id, { classId: cls!.id, streamId: streamId || null });
  }
  const site = siteUrl();
  const select = "h-9 rounded-md border border-slate-300 bg-white px-2 text-sm";
  return (
    <>
      <Link href="/report-cards" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Report Cards</Link>
      <PageHeader title="Send report cards to parents" description="Each learner's main parent gets their own child's card: by email with the PDF attached, or by WhatsApp with a private link that opens the card." />
      {!allowed && <Alert tone="warn" className="mb-4">You also need permission to print report cards to send them.</Alert>}
      <form className="mb-4 flex flex-wrap items-end gap-2" action="/report-cards/send">
        <select name="examId" defaultValue={exam?.id ?? ""} aria-label="Examination" className={select}>
          <option value="">Choose the report (exam)</option>
          {exams.map((e) => <option key={e.id} value={e.id}>{examLabel(e)}</option>)}
        </select>
        <select name="classId" defaultValue={cls?.id ?? ""} aria-label="Class" className={select}>
          <option value="">Choose a class</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {cls && (
          <select name="streamId" defaultValue={streamId ?? ""} aria-label="Stream" className={select}>
            <option value="">All streams</option>
            {cls.streams.map((s) => <option key={s.id} value={s.id}>{cls.code} {s.name}</option>)}
          </select>
        )}
        <Button type="submit" size="sm">Show</Button>
      </form>
      {!exams.length && <Alert>No examination has results yet. Enter marks, then print the report cards first.</Alert>}
      {exams.length > 0 && !ready && allowed && <Alert>Choose the report and the class (and stream), then Show.</Alert>}
      {ready && (
        rows.length === 0
          ? (activeHere === 0
              ? <Alert tone="warn">There are no active learners in {cls!.name}{streamName ? ` ${streamName}` : ""}{streamName ? ` — the ${cls!.name} learners are in other streams. Choose another stream, or All streams.` : "."}</Alert>
              : <Alert>No results for {cls!.name}{streamName ? ` ${streamName}` : ""} in {exam!.name}. Open Examinations → the exam → Results and generate them first.</Alert>)
          : <ReportCardSender
              key={`${exam!.id}:${cls!.id}:${streamId ?? ""}`}
              examId={exam!.id} examLabel={examLabel(exam!)} school={school.name} emailReady={channelConfigured("EMAIL")} days={SHARE_DAYS}
              contactsHref={can(user, "guardians.manage") ? `/students/parents?classId=${cls!.id}${streamId ? `&streamId=${streamId}` : ""}&back=${encodeURIComponent(`/report-cards/send?examId=${exam!.id}&classId=${cls!.id}${streamId ? `&streamId=${streamId}` : ""}`)}` : null}
              rows={rows.map((r) => ({
                studentId: r.studentId, name: r.name, first: r.first, admissionNo: r.admissionNo, cls: r.cls,
                parent: r.parent, link: r.share ? shareUrl(site, r.share.token) : null,
                emailTo: r.share?.emailTo ?? null, emailStatus: r.share?.emailStatus ?? null, emailError: r.share?.emailError ?? null,
                emailedAt: r.share?.emailedAt?.toISOString() ?? null, openedCount: r.share?.openedCount ?? 0, lastOpenedAt: r.share?.lastOpenedAt?.toISOString() ?? null,
              }))}
            />
      )}
    </>
  );
}
