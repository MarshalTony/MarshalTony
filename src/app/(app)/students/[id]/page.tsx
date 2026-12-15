/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { homeLine } from "@/lib/home-location";
import { notFound } from "next/navigation";
import { FileText, IdCard, Pencil, Printer, Trash2, LogOut, PenLine } from "lucide-react";
import { prisma } from "@/lib/db";
import { classSubjectStatus } from "@/server/class-subjects";
import { STATUS_LABEL } from "@/lib/class-subjects";
import { requirePage, can } from "@/server/auth";
import {
  changeStudentStatus, createStudentAccount, reportIdCardProblem, restoreStudent, deleteStudent, linkGuardian, saveGuardian, setStudentSubjects, transferStream, unlinkGuardian, createGuardianAccount,
} from "@/server/actions/students";
import { Button } from "@/components/ui/button";
import { Alert, Badge, Card, CardContent, CardHeader, CardTitle, DL, PageHeader, StatusBadge } from "@/components/ui/card";
import { CheckboxField, ConfirmAction, FormDialog, Grid, SelectField, TextAreaField, TextField } from "@/components/forms";
import { Table, THead, TH, TR, TD } from "@/components/data-table";
import { ResultsHistory } from "@/components/results-history";
import { balanceOf } from "@/lib/fees";
import { fmtDate, studentName, ugx } from "@/lib/utils";
import { cancelledLabel, cardDate } from "@/lib/id-card";
import { statusLabel } from "@/lib/student-status";
import { summarise } from "@/lib/register";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { greetName } from "@/lib/whatsapp";

export default async function StudentProfile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ admitted?: string }> }) {
  const user = await requirePage("students.view");
  const { id } = await params;
  const justAdmitted = (await searchParams).admitted === "1";
  const s = await prisma.student.findUnique({
    where: { id },
    include: {
      schoolClass: { include: { streams: { where: { isActive: true }, orderBy: { name: "asc" } } } }, stream: true, combination: true, user: true, house: true,
      clubs: { include: { club: true }, orderBy: { club: { name: "asc" } } },
      confirmations: { where: { term: { isCurrent: true } }, include: { term: true } },
      idCardIssues: { orderBy: { firstIssuedAt: "desc" } },
      guardians: { include: { guardian: { include: { user: true, _count: { select: { students: true } } } } } },
      enrollments: { include: { academicYear: true, schoolClass: true, stream: true }, orderBy: { academicYear: { startDate: "desc" } } },
    },
  });
  if (!s) notFound();
  const year = await prisma.academicYear.findFirst({ where: { isCurrent: true } });
  const [subjects, levelSubjects, allGuardians, ledger, attendance] = await Promise.all([
    prisma.studentSubject.findMany({ where: { studentId: id, academicYearId: year?.id }, include: { subject: true }, orderBy: { subject: { name: "asc" } } }),
    prisma.subject.findMany({ where: { level: s.schoolClass.level, isActive: true }, orderBy: { name: "asc" } }),
    can(user, "guardians.manage") ? prisma.guardian.findMany({ orderBy: { fullName: "asc" }, select: { id: true, fullName: true, phone: true } }) : [],
    can(user, "fees.view") ? prisma.ledgerEntry.findMany({ where: { studentId: id }, select: { debit: true, credit: true } }) : null,
    prisma.term.findFirst({ where: { isCurrent: true } }).then(async (term) => ({
      term,
      rows: await prisma.studentAttendance.findMany({ where: { studentId: id, ...(term ? { date: { gte: term.startDate, lte: term.endDate } } : {}) }, select: { date: true, status: true, remark: true }, orderBy: { date: "desc" } }),
    })),
  ]);
  const manage = can(user, "students.manage");
  const enrolled = new Set(subjects.map((x) => x.subjectId));
  // O-Level: how each subject is taken in this student's class (Subjects by class); not-offered ones are hidden unless already taken.
  const { status: classStatus } = await classSubjectStatus(prisma, s.classId);
  const pickable = levelSubjects.filter((sub) => s.schoolClass.level !== "O_LEVEL" || classStatus.get(sub.id) !== "NOT_OFFERED" || enrolled.has(sub.id));
  const tag = (sub: (typeof levelSubjects)[number]) => (s.schoolClass.level === "O_LEVEL" ? STATUS_LABEL[classStatus.get(sub.id) ?? "OPTIONAL"].toLowerCase() : sub.category.toLowerCase());
  const att = summarise(Object.fromEntries(["PRESENT", "ABSENT", "LATE", "EXCUSED"].map((k) => [k, attendance.rows.filter((r) => r.status === k).length])));
  const missed = attendance.rows.filter((r) => r.status !== "PRESENT").slice(0, 8);

  return (
    <>
      <PageHeader
        title={studentName(s)}
        description={`${s.admissionNo} · ${s.schoolClass.name} ${s.stream.name} · ${s.residence === "DAY" ? "Day scholar" : "Boarder"}`}
        actions={
          <>
            <Button asChild><a href={`/api/pdf/student-profile/${s.id}`} target="_blank"><Printer />Print full profile</a></Button>
            <Button asChild variant="outline"><a href={`/api/pdf/admission-form/${s.id}`} target="_blank"><Printer />Admission form</a></Button>
            {can(user, "students.manage") && <Button asChild variant="outline"><a href={`/api/pdf/id-cards?studentId=${s.id}`} target="_blank"><IdCard />ID card</a></Button>}
            {can(user, "students.manage") && <Button asChild variant="outline"><Link href={`/students/signatures?classId=${s.classId}&streamId=${s.streamId}&studentId=${s.id}`}><PenLine />{s.signatureFileId ? "Signature ✓" : "Add signature"}</Link></Button>}
            {can(user, "fees.view") && <Button asChild variant="outline"><Link href={`/fees/students/${s.id}`}><FileText />Fees account</Link></Button>}
            <Button asChild variant="outline"><Link href={`/students/${s.id}/leaving`}><LogOut />Leaving & clearance</Link></Button>
            {manage && <Button asChild><Link href={`/students/${s.id}/edit`}><Pencil />Edit</Link></Button>}
            {manage && s.status !== "DELETED" && <ConfirmAction action={deleteStudent} fields={{ id: s.id, fromProfile: "true" }} label="Delete" variant="destructive" size="default" icon={<Trash2 />}
              confirm={`Delete ${studentName(s)} (${s.admissionNo})? They are removed from every list, but can be restored from Students → Deleted if it was a mistake. For a student who left the school, use Change status (Left school / Transferred) instead.`} />}
          </>
        }
      />
      {justAdmitted && <Alert tone="success" className="mb-4">Admitted from the online application — student number <b>{s.admissionNo}</b>, class, subjects, parent and photo are set. Now call the parent with the good news.</Alert>}
      {s.status === "DELETED" ? (
        <Alert tone="warn" className="mb-4">
          <span className="flex flex-wrap items-center gap-3">
            <span className="flex-1">This student was <b>deleted</b>{s.deletedAt ? ` on ${fmtDate(s.deletedAt)}` : ""}: hidden from every list, mark sheet and report. Nothing has been erased.</span>
            {manage && <ConfirmAction action={restoreStudent} fields={{ id: s.id }} label="Restore" size="sm" confirm={`Restore ${studentName(s)}? They come back as ${statusLabel(s.statusBeforeDelete ?? "ACTIVE").toLowerCase()} with all their records.`} />}
          </span>
        </Alert>
      ) : s.status !== "ACTIVE" && <Alert tone="warn" className="mb-4">Status: {statusLabel(s.status)}{s.exitDate ? ` since ${fmtDate(s.exitDate)}` : ""}{s.exitReason ? ` — ${s.exitReason}` : ""}</Alert>}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Student details</CardTitle><StatusBadge status={s.status} /></CardHeader>
            <CardContent className="flex flex-col gap-5 sm:flex-row">
              <div className="shrink-0">
                {s.photoFileId ? <img src={`/api/files/${s.photoFileId}`} alt="Passport photo" className="h-32 w-28 rounded-md border object-cover" />
                  : <div className="flex h-32 w-28 items-center justify-center rounded-md border bg-slate-50 text-xs text-slate-400">No photo</div>}
              </div>
              <DL cols={3} items={[
                ["Gender", s.gender === "MALE" ? "Male" : "Female"], ["Date of birth", fmtDate(s.dateOfBirth)], ["Admitted", fmtDate(s.admissionDate)],
                ["Class", `${s.schoolClass.name} ${s.stream.name}`], ["Combination", s.combination?.code ?? "—"], ["Residence", s.residence === "DAY" ? "Day" : "Boarding"],
                ["Reported this term", s.confirmations[0] ? `Yes — confirmed ${fmtDate(s.confirmations[0].confirmedAt)}` : "Not confirmed yet"], ["House", s.house?.name ?? "—"], ["Clubs", s.clubs.length ? s.clubs.map((m) => `${m.club.name}${m.role ? ` (${m.role})` : ""}`).join(", ") : "—"],
                ["Nationality", s.nationality], ["Religion", s.religion], ["Previous school", s.previousSchool],
                ["UNEB index no.", s.unebIndexNo], ["LIN", s.linNumber], ["SchoolPay code", s.schoolPayCode], ["Home", homeLine(s) || null], ["Home address", s.homeAddress],
                ["Emergency contact", s.emergencyContactName ? `${s.emergencyContactName} (${s.emergencyContactPhone ?? "—"})` : "—"],
                ["Medical information", s.medicalInfo], ["Portal account", s.user ? `${s.user.username}${s.user.isActive ? "" : " (inactive)"}` : "None"],
              ]} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Subjects ({year?.name})</CardTitle>
              {(manage || can(user, "academics.manage")) && (
                <FormDialog trigger="Change subjects" title="Subjects for the current year" action={setStudentSubjects} triggerVariant="outline" triggerSize="sm" wide>
                  <input type="hidden" name="id" value={s.id} />
                  {s.schoolClass.level === "A_LEVEL" && (
                    <p className="rounded-md bg-slate-50 p-2 text-sm text-slate-600">Tick 3 principal subjects, General Paper and Sub-Maths <i>or</i> Sub-ICT. The <b>combination follows the subjects</b> (e.g. Literature, Entrepreneurship, Geography + Sub-ICT → LEG/ICT; a new combination is added when needed) and the learner moves to the Arts or Sciences stream to match. Now: <b>{s.combination?.code ?? "none"}</b>.</p>
                  )}
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {pickable.map((sub) => (
                      <label key={sub.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="subjectIds[]" value={sub.id} defaultChecked={enrolled.has(sub.id)} />
                        {sub.name} <span className="text-xs text-slate-400">{tag(sub)}</span>
                      </label>
                    ))}
                  </div>
                </FormDialog>
              )}
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {subjects.map((x) => <Badge key={x.id} color={x.subject.category === "SUBSIDIARY" ? "purple" : "blue"}>{x.subject.name}</Badge>)}
                {subjects.length === 0 && <p className="text-sm text-slate-500">No subjects enrolled for the current year.</p>}
              </div>
            </CardContent>
          </Card>

          <ResultsHistory studentId={s.id} canPrint={can(user, "reportcards.generate", "results.view")} />

          <Card>
            <CardHeader><CardTitle>Class history</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <THead><tr><TH>Year</TH><TH>Class</TH><TH>Outcome</TH></tr></THead>
                <tbody>{s.enrollments.map((e) => <TR key={e.id}><TD>{e.academicYear.name}</TD><TD>{e.schoolClass.name} {e.stream.name}</TD><TD><StatusBadge status={e.status} /></TD></TR>)}</tbody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          {can(user, "students.manage") && (() => {
            const card = s.idCardIssues.find((c) => !c.cancelledAt && c.timesIssued > 0);
            const old = s.idCardIssues.filter((c) => c.cancelledAt);
            return (
              <Card>
                <CardHeader>
                  <CardTitle>ID card</CardTitle>
                  {card && (
                    <FormDialog trigger="Lost / damaged" title="Report the ID card lost or damaged" action={reportIdCardProblem} triggerVariant="outline" triggerSize="sm" submitLabel="Cancel old card">
                      <input type="hidden" name="id" value={s.id} />
                      <p className="text-sm text-slate-600">The current card (issued {cardDate(card.firstIssuedAt)}) will stop working at once: scanning its QR code shows <b>Not valid</b>. Then print the replacement — it gets a new QR code and today&apos;s date of issue.</p>
                      <SelectField label="What happened?" name="reason" required options={[{ value: "LOST", label: "Lost" }, { value: "DAMAGED", label: "Damaged" }]} />
                      <TextField label="Note (optional)" name="note" placeholder="e.g. lost on the way home; fee paid for replacement" />
                    </FormDialog>
                  )}
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {card ? (
                    <p>Issued <b>{cardDate(card.firstIssuedAt)}</b> · valid until <b>{cardDate(card.validUntil)}</b>{card.timesIssued > 1 ? ` · printed ${card.timesIssued} times` : ""}</p>
                  ) : <p className="text-slate-500">{old.length ? "The last card was cancelled — print the replacement." : "No ID card printed yet."}</p>}
                  {old.length > 0 && (
                    <ul className="space-y-0.5 text-xs text-slate-500">
                      {old.map((c) => <li key={c.id}>Card issued {cardDate(c.firstIssuedAt)} — {cancelledLabel(c.cancelReason)} on {cardDate(c.cancelledAt)}{c.cancelNote ? ` (${c.cancelNote})` : ""}</li>)}
                    </ul>
                  )}
                  <Button asChild size="sm" variant={card ? "outline" : "default"}><a href={`/api/pdf/id-cards?studentId=${s.id}`} target="_blank"><IdCard />{card ? "Print again" : old.length ? "Print replacement" : "Print ID card"}</a></Button>
                </CardContent>
              </Card>
            );
          })()}
          {ledger && (
            <Card>
              <CardHeader><CardTitle>Fees balance</CardTitle></CardHeader>
              <CardContent>
                <p className={`text-2xl font-semibold ${balanceOf(ledger) > 0 ? "text-red-700" : "text-emerald-700"}`}>{ugx(balanceOf(ledger))}</p>
                <p className="text-xs text-slate-500">{balanceOf(ledger) > 0 ? "Outstanding" : balanceOf(ledger) < 0 ? "Credit (prepaid)" : "Fully paid"}</p>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Attendance{attendance.term ? ` — ${attendance.term.name}` : ""}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {att.days ? <>
                <p>Days present <b>{att.present} of {att.days}</b> <span className={att.pct! < 90 ? "font-semibold text-red-700" : "text-slate-500"}>({att.pct}%)</span></p>
                <p className="text-slate-600">Absent <b>{att.absent}</b> · Late <b>{att.late}</b> · Excused <b>{att.excused}</b></p>
                {missed.length > 0 && <ul className="space-y-0.5 border-t border-slate-100 pt-2 text-xs text-slate-600">{missed.map((m) => <li key={m.date.toISOString()}>{fmtDate(m.date)} — <b className={m.status === "ABSENT" ? "text-red-700" : ""}>{m.status.toLowerCase()}</b>{m.remark ? ` (${m.remark})` : ""}</li>)}</ul>}
              </> : <p className="text-slate-500">No register taken for this student this term.</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Parents & guardians</CardTitle>
              {can(user, "guardians.manage") && (
                <div className="flex gap-1">
                  <FormDialog trigger="Add new" title="Add a parent / guardian" action={saveGuardian} triggerSize="sm" triggerVariant="secondary">
                    <input type="hidden" name="studentId" value={s.id} />
                    <GuardianFields />
                  </FormDialog>
                  {allGuardians.length > 0 && (
                    <FormDialog trigger="Link existing" title="Link an existing parent" action={linkGuardian} triggerSize="sm" triggerVariant="outline">
                      <input type="hidden" name="studentId" value={s.id} />
                      <SelectField label="Parent / guardian" name="guardianId" required placeholder="Select" options={allGuardians.map((g) => ({ value: g.id, label: `${g.fullName} (${g.phone})` }))} />
                      <SelectField label="Relationship" name="relationship" required options={["Father", "Mother", "Guardian", "Sponsor", "Other"].map((r) => ({ value: r, label: r }))} />
                      <CheckboxField name="isPrimary" label="Primary contact" />
                    </FormDialog>
                  )}
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {s.guardians.map((g) => (
                <div key={g.guardianId} className="rounded border border-slate-200 p-3 text-sm">
                  <p className="font-medium">{g.guardian.fullName} {g.isPrimary && <Badge color="green">Primary</Badge>}</p>
                  <p className="text-slate-600">{g.relationship} · {g.guardian.phone}{g.guardian.email ? ` · ${g.guardian.email}` : ""}</p>
                  <WhatsAppLink compact phone={g.guardian.phone} text={`Dear ${greetName(g.guardian.fullName)}, greetings from the school about ${s.firstName} (${s.schoolClass.code} ${s.stream.name}). `} />
                  <p className="text-xs text-slate-500">Portal: {g.guardian.user ? g.guardian.user.username : "no account"}</p>
                  {can(user, "guardians.manage") && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      <FormDialog trigger="Edit" title="Edit parent / guardian" action={saveGuardian} triggerSize="sm" triggerVariant="outline">
                        <input type="hidden" name="id" value={g.guardianId} />
                        <input type="hidden" name="studentId" value={s.id} />
                        <GuardianFields g={g.guardian} relationship={g.relationship} isPrimary={g.isPrimary} />
                        {g.guardian._count.students > 1 && <p className="text-xs text-slate-500">This parent is linked to {g.guardian._count.students} learners — the change applies to all of them.</p>}
                      </FormDialog>
                      {!g.guardian.userId && <ConfirmAction action={createGuardianAccount} fields={{ guardianId: g.guardianId }} label="Create portal account" variant="secondary" />}
                      <ConfirmAction action={unlinkGuardian} fields={{ studentId: s.id, guardianId: g.guardianId }} label="Unlink" confirm="Unlink this guardian from the student?" />
                    </div>
                  )}
                </div>
              ))}
              {s.guardians.length === 0 && <p className="text-sm text-slate-500">No guardian recorded.</p>}
            </CardContent>
          </Card>
          {manage && (
            <Card>
              <CardHeader><CardTitle>Actions</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <FormDialog trigger="Transfer stream" title="Move to another stream" action={transferStream} triggerVariant="outline" triggerSize="sm">
                  <input type="hidden" name="id" value={s.id} />
                  <SelectField label="New stream" name="streamId" required options={s.schoolClass.streams.filter((x) => x.id !== s.streamId).map((x) => ({ value: x.id, label: `${s.schoolClass.code} ${x.name}` }))} placeholder="Select" />
                  <TextField label="Reason" name="reason" />
                </FormDialog>
                <FormDialog trigger="Change status" title="Change student status" action={changeStudentStatus} triggerVariant="outline" triggerSize="sm">
                  <input type="hidden" name="id" value={s.id} />
                  <SelectField label="Status" name="status" defaultValue={s.status} options={["ACTIVE", "SUSPENDED", "WITHDRAWN", "TRANSFERRED", "GRADUATED", "EXPELLED"].map((x) => ({ value: x, label: x }))} />
                  <Grid><TextField label="Date left" name="exitDate" type="date" /></Grid>
                  <TextAreaField label="Reason / destination school" name="exitReason" rows={2} />
                </FormDialog>
                {!s.userId && s.status === "ACTIVE" && <ConfirmAction action={createStudentAccount} fields={{ studentId: s.id }} label="Create student portal account" variant="secondary" />}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

type GuardianValues = { fullName: string; phone: string; altPhone: string | null; email: string | null; occupation: string | null; address: string | null; nationalId: string | null };
function GuardianFields({ g, relationship, isPrimary }: { g?: GuardianValues; relationship?: string; isPrimary?: boolean } = {}) {
  return (
    <>
      <TextField label="Full name" name="fullName" required defaultValue={g?.fullName ?? ""} />
      <Grid>
        <TextField label="Telephone" name="phone" required defaultValue={g?.phone ?? ""} />
        <TextField label="Alternative phone" name="altPhone" defaultValue={g?.altPhone ?? ""} />
        <TextField label="Email" name="email" type="email" defaultValue={g?.email ?? ""} />
        <TextField label="Occupation" name="occupation" defaultValue={g?.occupation ?? ""} />
      </Grid>
      {g && <><input type="hidden" name="address" value={g.address ?? ""} /><input type="hidden" name="nationalId" value={g.nationalId ?? ""} /></>}
      <SelectField label="Relationship" name="relationship" required defaultValue={relationship} options={[...new Set(["Father", "Mother", "Guardian", "Sponsor", "Other", ...(relationship ? [relationship] : [])])].map((r) => ({ value: r, label: r }))} />
      <CheckboxField name="isPrimary" label="Primary contact" defaultChecked={isPrimary} />
    </>
  );
}
