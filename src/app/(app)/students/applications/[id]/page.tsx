/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Phone } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { admitApplicant, decideApplication, inviteApplicant, saveApplicationNote } from "@/server/actions/applications";
import { ActionForm, FormDialog, Grid, SelectField, TextAreaField, TextField } from "@/components/forms";
import { Alert, Badge, Card, CardContent, CardHeader, CardTitle, DL, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { APP_STATUS, ageOnEntry, appStatusLabel, fmtInterview } from "@/lib/applications";
import { fmtDate, fmtDateTime } from "@/lib/utils";
import { kampalaToday } from "@/lib/register";
import { getSchool } from "@/server/school";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { WA_TEMPLATES, fillMessage, greetName } from "@/lib/whatsapp";
import { homeLine } from "@/lib/home-location";

export const metadata = { title: "Application" };

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("students.manage");
  const { id } = await params;
  const school = await getSchool();
  const a = await prisma.admissionApplication.findUnique({ where: { id }, include: { schoolClass: { include: { streams: { where: { isActive: true }, orderBy: { name: "asc" } } } }, combination: true, student: { select: { id: true, admissionNo: true } } } });
  if (!a) notFound();
  const files = await prisma.storedFile.findMany({ where: { id: { in: [a.photoFileId, a.resultSlipFileId, a.reportFileId].filter((x): x is string => !!x) } }, select: { id: true, mimeType: true } });
  const doc = (fid: string | null, label: string) => {
    if (!fid) return <div className="rounded-md border border-dashed border-slate-300 p-3 text-center text-xs text-slate-400">{label}: not given</div>;
    const f = files.find((x) => x.id === fid);
    return (
      <a href={`/api/files/${fid}`} target="_blank" data-no-progress className="block rounded-md border border-slate-200 p-2 text-center text-xs hover:border-brand-400">
        {f?.mimeType.startsWith("image/") ? <img src={`/api/files/${fid}`} alt={label} className="mx-auto mb-1 h-36 w-full rounded object-contain" /> : <FileText className="mx-auto mb-1 h-12 w-12 text-slate-400" />}
        {label} — open
      </a>
    );
  };
  const tone = APP_STATUS.find((s) => s.value === a.status)?.tone ?? "default";
  const tel = a.guardianPhone.replace(/[^\d+]/g, "");
  const decided = a.status === "ADMITTED";
  const exam = a.schoolClass.code === "S5" ? "UCE" : "PLE";
  return (
    <>
      <Link href={`/students/applications?status=${a.status}&year=${a.entryYear}`} className="mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Applications</Link>
      <PageHeader title={`${a.lastName} ${a.firstName}${a.otherNames ? ` ${a.otherNames}` : ""}`} description={`${a.reference} · applying for ${a.schoolClass.name}${a.combination ? ` (${a.combination.code})` : ""} in ${a.entryYear} · received ${fmtDateTime(a.createdAt)}`}
        actions={<Badge color={tone === "slate" ? "default" : tone} className="text-sm">{appStatusLabel(a.status)}</Badge>} />
      {a.student && <Alert tone="success" className="mb-4">Admitted as <Link href={`/students/${a.student.id}`} className="font-semibold underline">{a.student.admissionNo}</Link> — the student record has been created.</Alert>}
      {a.status === "INVITED" && a.interviewAt && <Alert tone="warn" className="mb-4">Interview / entrance test: <b>{fmtInterview(a.interviewAt)}</b>{a.interviewNote ? ` — ${a.interviewNote}` : ""}. Make sure the parent has been called.</Alert>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>The child</CardTitle></CardHeader>
            <CardContent>
              <DL cols={3} items={[
                ["Sex", a.gender === "MALE" ? "Male" : "Female"], ["Date of birth", `${fmtDate(a.dateOfBirth)} (${ageOnEntry(a.dateOfBirth, a.entryYear)} yrs on 1 Jan ${a.entryYear})`], ["Day / boarding", a.residence === "DAY" ? "Day scholar" : "Boarding"],
                ["Nationality", a.nationality], ["Religion", a.religion], ["LIN", a.linNumber],
                ["Home", homeLine(a) || null], ["Home address", a.homeAddress], ["Health", a.medicalInfo], ["Combination", a.combination ? `${a.combination.code} — ${a.combination.name}` : a.schoolClass.code === "S5" ? "—" : null],
              ].filter(([, v]) => v !== null) as [string, string][]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Previous school and {exam} results</CardTitle></CardHeader>
            <CardContent>
              <DL cols={3} items={[["Previous school", a.previousSchool], [`${exam} index no.`, a.examIndexNo], ["Year", a.examYear ? String(a.examYear) : null], ...(exam === "PLE" ? [["Aggregate", a.examAggregate != null ? String(a.examAggregate) : null] as [string, string | null]] : []), ["Grades", a.examResults]] as [string, string][]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Documents</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">{doc(a.photoFileId, "Passport photo")}{doc(a.resultSlipFileId, `${exam} results slip`)}{doc(a.reportFileId, "Last school report")}</CardContent>
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Parent / guardian</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">{a.guardianName} <span className="font-normal text-slate-500">({a.guardianRelationship})</span></p>
              <div className="flex flex-wrap gap-2">
                <a href={`tel:${tel}`} className="inline-flex items-center gap-1.5 rounded-md bg-brand-700 px-3 py-2 font-medium text-white hover:bg-brand-800"><Phone className="h-4 w-4" />Call {a.guardianPhone}</a>
                <WhatsAppLink phone={a.guardianPhone} text={a.student
                  ? fillMessage(WA_TEMPLATES.applicationAdmitted, { parent: greetName(a.guardianName), student: `${a.firstName} ${a.lastName}`, school: school.name, class: a.schoolClass.name, adm: a.student.admissionNo })
                  : a.status === "INVITED" && a.interviewAt
                    ? fillMessage(WA_TEMPLATES.applicationInvite, { parent: greetName(a.guardianName), student: `${a.firstName} ${a.lastName}`, first: a.firstName, school: school.name, ref: a.reference, when: fmtInterview(a.interviewAt), note: a.interviewNote ?? "" }).trim()
                    : `Dear ${greetName(a.guardianName)}, this is ${school.name} about the application of ${a.firstName} ${a.lastName} (${a.reference}). `} />
              </div>
              {a.guardianAltPhone && <p>Other phone: <a className="text-brand-700 underline" href={`tel:${a.guardianAltPhone.replace(/[^\d+]/g, "")}`}>{a.guardianAltPhone}</a></p>}
              {a.guardianEmail && <p>Email: <a className="text-brand-700 underline" href={`mailto:${a.guardianEmail}`}>{a.guardianEmail}</a></p>}
              {a.guardianOccupation && <p className="text-slate-600">{a.guardianOccupation}</p>}
            </CardContent>
          </Card>
          {!decided && (
            <Card>
              <CardHeader><CardTitle>Decision</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-2">
                <FormDialog trigger={a.status === "INVITED" ? "Change interview date" : "Invite for interview"} title="Invite for interview / entrance test" action={inviteApplicant} triggerVariant={a.status === "RECEIVED" ? "default" : "outline"}
                  description={`After saving, call ${a.guardianName} on ${a.guardianPhone} to tell them the date.`}>
                  <input type="hidden" name="id" value={a.id} />
                  <Grid><TextField label="Date" name="date" type="date" required min={kampalaToday()} /><TextField label="Time" name="time" type="time" defaultValue="09:00" /></Grid>
                  <TextField label="Note (optional)" name="interviewNote" placeholder="e.g. bring the original results slip and a pen" />
                </FormDialog>
                <FormDialog trigger="Admit" title={`Admit ${a.firstName} ${a.lastName} into ${a.schoolClass.name}`} action={admitApplicant} triggerVariant={a.status === "INVITED" ? "default" : "outline"} submitLabel="Admit and create the student"
                  description="This registers the student: admission number, class and stream, subjects, parent, and the passport photo. Then call the parent with the good news.">
                  <input type="hidden" name="id" value={a.id} />
                  <SelectField label="Stream" name="streamId" required options={a.schoolClass.streams.map((s) => ({ value: s.id, label: `${a.schoolClass.code} ${s.name}` }))} hint={a.schoolClass.code === "S5" ? "For S5 the stream follows the combination (Arts / Sciences) automatically." : undefined} />
                  <TextField label="Admission number" name="admissionNo" hint="Leave blank to give the next number automatically" />
                </FormDialog>
                {([["WAITING_LIST", "Waiting list"], ["NOT_ADMITTED", "Not admitted"], ["WITHDRAWN", "Withdrawn by parent"], ...(a.status !== "RECEIVED" ? [["RECEIVED", "Back to New"]] : [])] as [string, string][]).filter(([v]) => v !== a.status).map(([v, l]) => (
                  <FormDialog key={v} trigger={l} title={`Mark as “${l}”`} action={decideApplication} triggerVariant="outline" submitLabel="Save">
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="status" value={v} />
                    <TextAreaField label="Reason / note (optional)" name="officeNote" rows={2} defaultValue={a.officeNote ?? ""} />
                  </FormDialog>
                ))}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Office note</CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={saveApplicationNote} submitLabel="Save note">
                <input type="hidden" name="id" value={a.id} />
                <TextAreaField label="Only the office sees this" name="officeNote" rows={3} defaultValue={a.officeNote ?? ""} placeholder="e.g. called 3 Dec, parent will come on Saturday; interview score 64%" />
              </ActionForm>
              {a.decidedAt && <p className="mt-2 text-xs text-slate-500">Last decision {fmtDateTime(a.decidedAt)}</p>}
            </CardContent>
          </Card>
          <p className="text-center"><Button asChild variant="ghost" size="sm"><Link href={`/students/applications?status=${a.status}`}>Back to the list</Link></Button></p>
        </div>
      </div>
    </>
  );
}
