import { CheckCircle2, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSchool } from "@/server/school";
import { SchoolLogo } from "@/components/logo";
import { ThemeStyle } from "@/components/theme-style";
import { isToken, shortCode, type CardSnapshot } from "@/lib/report-verify";
import { fmtDateTime, studentName } from "@/lib/utils";
import { photoBuffers } from "@/server/reports/photos";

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
  // Not a report card? It may be a student ID card.
  const idCard = !snap && isToken(token)
    ? await prisma.idCardIssue.findUnique({ where: { token }, include: { student: { include: { schoolClass: true, stream: true } } } })
    : null;
  if (idCard && idCard.timesIssued > 0) {
    await prisma.idCardIssue.update({ where: { id: idCard.id }, data: { verifiedCount: { increment: 1 }, lastVerifiedAt: new Date() } }).catch(() => {});
    const st = idCard.student;
    const photo = st.photoFileId ? (await photoBuffers([st.photoFileId], { maxPx: 320 })).get(st.photoFileId) : undefined;
    const problem = idCard.cancelledAt
      ? { title: `Not valid — this card was reported ${idCard.cancelReason === "LOST" ? "lost" : "damaged"}`, text: `It was cancelled on ${fmtDateTime(idCard.cancelledAt)} and replaced by a new card. Whoever holds it may not be the student: ask for the current card.` }
      : idCard.validUntil && idCard.validUntil.getTime() < new Date(new Date().toISOString().slice(0, 10)).getTime()
        ? { title: "Card expired", text: `This card was valid until ${idCard.validUntil.toISOString().slice(0, 10).split("-").reverse().join("/")}. The holder needs a new card.` }
        : null;
    return <IdCardResult school={school} token={token} active={st.status === "ACTIVE"} status={st.status} issuedAt={idCard.firstIssuedAt} validUntil={idCard.validUntil} problem={problem}
      student={{ name: studentName(st), admissionNo: st.admissionNo, className: `${st.schoolClass.name} ${st.stream.name}`, residence: st.residence === "DAY" ? "Day scholar" : "Boarder", photo: photo ? `data:image/jpeg;base64,${photo.toString("base64")}` : null }} />;
  }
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
              <p className="text-lg font-semibold text-red-900">Not a genuine document</p>
              <p className="text-sm text-red-900">This code is not in {school.name}&apos;s records: the report card or ID card may be fake or copied. Please contact the school to check.</p>
            </div>
          </div>
        )}
        {contact && <p className="text-center text-xs text-slate-500">{school.name}{school.poBox ? ` · ${school.poBox}` : ""} · {contact}</p>}
      </main>
    </div>
  );
}

type School = Awaited<ReturnType<typeof getSchool>>;

/** Result of scanning the QR code on the back of a student ID card. */
function IdCardResult({ school, token, active, status, issuedAt, validUntil, problem, student }: {
  school: School; token: string; active: boolean; status: string; issuedAt: Date; validUntil: Date | null; problem: { title: string; text: string } | null;
  student: { name: string; admissionNo: string; className: string; residence: string; photo: string | null };
}) {
  const contact = [school.phone, school.email].filter(Boolean).join(" · ");
  return (
    <div className="min-h-screen bg-slate-50">
      <ThemeStyle />
      <header className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          <SchoolLogo fileId={school.logoFileId} size={48} tile />
          <div>
            <p className="font-semibold leading-tight">{school.name}</p>
            <p className="text-xs text-brand-200">Student ID verification</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        {problem ? (
          <div className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4">
            <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-red-600" />
            <div>
              <p className="text-lg font-semibold text-red-900">{problem.title}</p>
              <p className="text-sm text-red-900">{problem.text}</p>
            </div>
          </div>
        ) : active ? (
          <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4">
            <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600" />
            <div>
              <p className="text-lg font-semibold text-emerald-900">Valid student ID</p>
              <p className="text-sm text-emerald-900">This card was issued by {school.name} and the holder is a <b>current student</b>. Check that the face matches the photo below.</p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4">
            <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-red-600" />
            <div>
              <p className="text-lg font-semibold text-red-900">Not valid — no longer a student</p>
              <p className="text-sm text-red-900">This card was issued by {school.name}, but the holder is no longer a current student ({({ WITHDRAWN: "left the school", TRANSFERRED: "transferred", GRADUATED: "completed", EXPELLED: "expelled", SUSPENDED: "suspended", DELETED: "record withdrawn by the school" } as Record<string, string>)[status] ?? status.toLowerCase()}). The card should have been returned to the school.</p>
            </div>
          </div>
        )}
        <section className="flex gap-4 rounded-lg border border-slate-200 bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {student.photo ? <img src={student.photo} alt={`Photo of ${student.name}`} className="h-32 w-28 shrink-0 rounded-md object-cover" /> : <div className="flex h-32 w-28 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs text-slate-400">No photo</div>}
          <dl className="grid flex-1 content-start gap-2 text-sm">
            <div><dt className="text-xs text-slate-500">Name</dt><dd className="text-base font-semibold">{student.name.toUpperCase()}</dd></div>
            <div><dt className="text-xs text-slate-500">Admission no.</dt><dd className="font-mono">{student.admissionNo}</dd></div>
            <div><dt className="text-xs text-slate-500">Class</dt><dd>{student.className} · {student.residence}</dd></div>
          </dl>
        </section>
        <p className="text-xs text-slate-500">Card issued {issuedAt.toISOString().slice(0, 10).split("-").reverse().join("/")}{validUntil ? ` · valid until ${validUntil.toISOString().slice(0, 10).split("-").reverse().join("/")}` : ""} · code {shortCode(token)}.</p>
        {contact && <p className="text-center text-xs text-slate-500">{school.name}{school.poBox ? ` · ${school.poBox}` : ""} · {contact}</p>}
      </main>
    </div>
  );
}
