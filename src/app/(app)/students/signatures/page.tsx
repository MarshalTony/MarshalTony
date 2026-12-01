/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { removeStudentSignature, setStudentSignature } from "@/server/actions/students";
import { ScorePicker } from "@/components/score-picker";
import { SignatureField } from "@/components/signature-field";
import { ActionForm, ConfirmAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Alert, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { sp, type SP } from "@/components/data-table";
import { studentName } from "@/lib/utils";

export const metadata = { title: "Student signatures" };

/**
 * Students → Manage → Signatures: capture each student's signature for the ID card — on a phone or tablet screen, or from
 * a photo of it on white paper. Pick a class (or stream); "Save & next" moves to the next student who has not signed.
 */
export default async function StudentSignaturesPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("students.manage");
  const q = await searchParams;
  const classes = await prisma.schoolClass.findMany({ where: { isActive: true }, include: { streams: { where: { isActive: true }, orderBy: { name: "asc" } } }, orderBy: { order: "asc" } });
  const cls = classes.find((c) => c.id === sp(q, "classId"));
  const stream = cls?.streams.find((s) => s.id === sp(q, "streamId"));
  const base = `/students/signatures?classId=${cls?.id ?? ""}${stream ? `&streamId=${stream.id}` : ""}`;

  const header = (
    <PageHeader
      title="Student signatures"
      description="Each student signs once — on this screen with a finger (phone or tablet) or the mouse, or on white paper photographed. The signature prints on their ID card above “Holder's signature”."
      actions={<Button asChild variant="outline"><Link href="/students">Back to students</Link></Button>}
    />
  );
  const picker = (
    <ScorePicker fields={[
      { name: "classId", label: "Class", placeholder: "Select class", value: cls?.id, resets: ["streamId", "studentId"], options: classes.map((c) => ({ value: c.id, label: c.name })) },
      { name: "streamId", label: "Stream (optional)", placeholder: "All streams", value: stream?.id, resets: ["studentId"], options: (cls?.streams ?? []).map((s) => ({ value: s.id, label: s.name })) },
    ]} />
  );
  if (!cls) return <>{header}{picker}<Alert>Select a class to start.</Alert></>;

  const students = await prisma.student.findMany({
    where: { classId: cls.id, status: "ACTIVE", ...(stream ? { streamId: stream.id } : {}) },
    select: { id: true, firstName: true, lastName: true, otherNames: true, admissionNo: true, photoFileId: true, signatureFileId: true, stream: { select: { name: true } } },
    orderBy: [{ stream: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
  });
  const done = students.filter((s) => s.signatureFileId).length;
  const current = students.find((s) => s.id === sp(q, "studentId")) ?? students.find((s) => !s.signatureFileId) ?? students[0];
  const idx = current ? students.indexOf(current) : -1;
  // After saving: the next student (in list order) who has not signed yet, else stay.
  const nextUnsigned = current ? [...students.slice(idx + 1), ...students.slice(0, idx)].find((s) => !s.signatureFileId) : undefined;
  const nextHref = nextUnsigned ? `${base}&studentId=${nextUnsigned.id}` : `${base}&studentId=${current?.id ?? ""}`;

  return (
    <>
      {header}
      {picker}
      {students.length === 0 ? <Alert>No active students in this class.</Alert> : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Card>
            <CardHeader>
              <CardTitle>
                {studentName(current!)} <span className="text-sm font-normal text-slate-500">· {current!.admissionNo} · {cls.name} {current!.stream.name}</span>
                <span className="block text-xs font-normal text-slate-500">Student {idx + 1} of {students.length}</span>
              </CardTitle>
              {current!.signatureFileId && <ConfirmAction action={removeStudentSignature} fields={{ id: current!.id }} label="Remove signature" variant="ghost" confirm={`Remove ${studentName(current!)}'s signature?`} />}
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex items-center gap-3">
                {current!.photoFileId
                  ? <img src={`/api/files/${current!.photoFileId}`} alt={`Photo of ${studentName(current!)}`} className="h-20 w-16 rounded object-cover" />
                  : <div className="flex h-20 w-16 items-center justify-center rounded bg-slate-100 text-[10px] text-slate-400">No photo</div>}
                <p className="text-sm text-slate-600">Check it is the right student, then let them sign. Press <b>Use this signature</b>, then <b>Save &amp; next</b>.</p>
              </div>
              <ActionForm key={current!.id} action={setStudentSignature} submitLabel={nextUnsigned ? "Save & next" : "Save signature"}>
                <input type="hidden" name="id" value={current!.id} />
                <input type="hidden" name="next" value={nextHref} />
                <SignatureField name="signature" alt={`Signature of ${studentName(current!)}`} currentUrl={current!.signatureFileId ? `/api/files/${current!.signatureFileId}` : null} />
              </ActionForm>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{done} of {students.length} signed<span className="mt-2 block h-1.5 rounded-full bg-slate-100"><span className="block h-1.5 rounded-full bg-emerald-500" style={{ width: `${Math.round((done / students.length) * 100)}%` }} /></span></CardTitle></CardHeader>
            <CardContent className="max-h-[32rem] overflow-y-auto p-0">
              <ul>
                {students.map((s) => (
                  <li key={s.id}>
                    <Link href={`${base}&studentId=${s.id}`} className={`flex items-center gap-2 border-t border-slate-100 px-4 py-2 text-sm hover:bg-slate-50 ${s.id === current!.id ? "bg-brand-50 font-medium" : ""}`}>
                      {s.signatureFileId ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="h-4 w-4 shrink-0 text-slate-300" />}
                      <span className="flex-1 truncate">{studentName(s)}</span>
                      <span className="font-mono text-[11px] text-slate-400">{s.stream.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
