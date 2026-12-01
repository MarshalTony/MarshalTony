import { CheckCircle2, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSchool } from "@/server/school";
import { SchoolLogo } from "@/components/logo";
import { ThemeStyle } from "@/components/theme-style";
import { isToken, shortCode, type CardSnapshot } from "@/lib/report-verify";
import { fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify a report card", robots: { index: false, follow: false } };

/**
 * Public page opened by the QR code on a report card (no sign-in). Shows the school's official copy of the card as
 * last printed, so a parent, another school or an employer can compare it with the paper. Unknown codes = not genuine.
 */
export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [school, issue] = await Promise.all([
    getSchool(),
    isToken(token) ? prisma.reportCardIssue.findUnique({ where: { token } }) : Promise.resolve(null),
  ]);
  const snap = issue && issue.timesIssued > 0 ? (issue.snapshot as unknown as CardSnapshot) : null;
  if (issue && snap) {
    await prisma.reportCardIssue.update({ where: { id: issue.id }, data: { verifiedCount: { increment: 1 }, lastVerifiedAt: new Date() } }).catch(() => {});
  }
  const contact = [school.phone, school.email].filter(Boolean).join(" · ");

  return (
    <div className="min-h-screen bg-slate-50">
      <ThemeStyle />
      <header className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          <SchoolLogo fileId={school.logoFileId} size={48} tile />
          <div>
            <p className="font-semibold leading-tight">{school.name}</p>
            <p className="text-xs text-brand-200">Report card verification</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        {snap ? (
          <>
            <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4">
              <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600" />
              <div>
                <p className="text-lg font-semibold text-emerald-900">Genuine report card</p>
                <p className="text-sm text-emerald-900">Issued by {school.name}. Below is the school&apos;s official copy. <b>Compare it with the paper:</b> if any name, mark or grade is different, the paper has been changed.</p>
              </div>
            </div>
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                <div className="col-span-2 sm:col-span-3"><dt className="text-xs text-slate-500">Student</dt><dd className="text-base font-semibold">{snap.student.name}</dd></div>
                <div><dt className="text-xs text-slate-500">Admission no.</dt><dd className="font-mono">{snap.student.admissionNo}</dd></div>
                <div><dt className="text-xs text-slate-500">Class</dt><dd>{snap.student.className}</dd></div>
                {snap.student.gender && <div><dt className="text-xs text-slate-500">Sex</dt><dd>{snap.student.gender}</dd></div>}
                <div><dt className="text-xs text-slate-500">Report</dt><dd>{snap.exam.name}</dd></div>
                <div><dt className="text-xs text-slate-500">Term</dt><dd>{snap.exam.term} {snap.exam.year}</dd></div>
                <div><dt className="text-xs text-slate-500">Verification code</dt><dd className="font-mono">{shortCode(token)}</dd></div>
              </dl>
            </section>
            <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>{snap.columns.map((c, i) => <th key={i} className={`p-2 ${i === 0 ? "text-left" : "text-center"}`}>{c}</th>)}</tr>
                </thead>
                <tbody>
                  {snap.rows.map((row, ri) => (
                    <tr key={ri} className="border-t border-slate-100">
                      {row.map((v, ci) => <td key={ci} className={`p-2 ${ci === 0 ? "font-medium" : "text-center"} ${ci === row.length - 1 ? "font-semibold" : ""}`}>{v}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            {snap.summary.length > 0 && (
              <section className="flex flex-wrap gap-2">
                {snap.summary.map((x) => <div key={x.label} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"><span className="block text-xs text-slate-500">{x.label}</span><b>{x.value}</b></div>)}
              </section>
            )}
            <p className="text-xs text-slate-500">
              Last printed by the school on {fmtDateTime(issue!.lastIssuedAt)}{issue!.timesIssued > 1 ? ` (printed ${issue!.timesIssued} times; if marks were corrected, the latest printing is the official one)` : ""}.
              A report card is only valid with the school stamp.
            </p>
          </>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4">
            <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-red-600" />
            <div>
              <p className="text-lg font-semibold text-red-900">Not a genuine report card</p>
              <p className="text-sm text-red-900">This code is not in {school.name}&apos;s records. The report card may be fake or copied. Please contact the school to check.</p>
            </div>
          </div>
        )}
        {contact && <p className="text-center text-xs text-slate-500">{school.name}{school.poBox ? ` · ${school.poBox}` : ""} · {contact}</p>}
      </main>
    </div>
  );
}
