import Link from "next/link";
import { Download, ExternalLink, Image as ImageIcon, Printer } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { applicationSettings, entryClasses } from "@/server/applications";
import { saveApplicationSettings } from "@/server/actions/applications";
import { ActionForm, CheckboxField, Grid, TextAreaField, TextField } from "@/components/forms";
import { Alert, Badge, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, THead, TH, TR, TD, sp, type SP } from "@/components/data-table";
import { APP_STATUS, ageOnEntry, appStatusLabel, fmtInterview, type AppStatus } from "@/lib/applications";
import { fmtDate, isoDate } from "@/lib/utils";
import { siteUrl } from "@/server/reports/verify";

export const metadata = { title: "Online applications" };

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("students.manage");
  const params = await searchParams;
  const [settings, classes] = await Promise.all([applicationSettings(), entryClasses()]);
  const year = Number(sp(params, "year") ?? settings.entryYear);
  const status = (APP_STATUS.find((s) => s.value === sp(params, "status"))?.value ?? "RECEIVED") as AppStatus;
  const classId = sp(params, "classId");
  const q = sp(params, "q")?.trim();
  const base = { entryYear: year, ...(classId ? { classId } : {}), ...(q ? { OR: [{ lastName: { contains: q, mode: "insensitive" as const } }, { firstName: { contains: q, mode: "insensitive" as const } }, { reference: { contains: q, mode: "insensitive" as const } }, { guardianPhone: { contains: q.replace(/\s/g, "") } }, { previousSchool: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [counts, rows, years] = await Promise.all([
    prisma.admissionApplication.groupBy({ by: ["status"], where: base, _count: true }),
    prisma.admissionApplication.findMany({ where: { ...base, status }, include: { schoolClass: true, combination: true }, orderBy: status === "INVITED" ? [{ interviewAt: "asc" }] : status === "RECEIVED" ? [{ createdAt: "asc" }] : [{ updatedAt: "desc" }], take: 500 }),
    prisma.admissionApplication.findMany({ distinct: ["entryYear"], select: { entryYear: true }, orderBy: { entryYear: "desc" } }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const link = (over: Record<string, string | undefined>) => `/students/applications?${new URLSearchParams(Object.entries({ year: String(year), status, classId, q, ...over }).filter(([, v]) => v) as [string, string][])}`;
  const url = `${siteUrl().replace(/\/$/, "")}/apply`;
  return (
    <>
      <PageHeader title="Online applications" description={`New entrants for ${year} — Senior One and Senior Five`} actions={
        <>
        <Button asChild variant="outline"><a href="/api/poster/applications?format=png" download><ImageIcon />Poster for WhatsApp</a></Button>
        <Button asChild variant="outline"><a href="/api/poster/applications?format=pdf" target="_blank"><Printer />Poster to print (A4)</a></Button>
        <Button asChild variant="outline"><a href={`/api/reports/applications?${new URLSearchParams(Object.entries({ year: String(year), status, classId: classId ?? "", format: "xlsx" }))}`}><Download />Excel list</a></Button>
        </>
      } />

      <Card className="mb-5">
        <CardHeader>
          <CardTitle>Applications are {settings.accepting ? <Badge color="green" className="ml-1 text-sm">OPEN</Badge> : <Badge color="red" className="ml-1 text-sm">CLOSED</Badge>}</CardTitle>
          <a href="/apply" target="_blank" className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline" data-no-progress>Open the form <ExternalLink className="h-3.5 w-3.5" /></a>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-slate-600">Parents apply at <span className="select-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-900">{url}</span> — share this link (WhatsApp, radio), or the ready-made poster above — it has a QR code that opens the form. {settings.applicationsOpen && !settings.accepting && <b className="text-amber-700">The closing date has passed, so the form shows “closed”.</b>}</p>
          <ActionForm action={saveApplicationSettings} submitLabel="Save">
            <Grid cols={3}>
              <CheckboxField name="applicationsOpen" label="Accept online applications" defaultChecked={settings.applicationsOpen} />
              <TextField label="Entry year" name="applicationsYear" type="number" defaultValue={settings.applicationsYear ?? settings.entryYear} />
              <TextField label="Closing date (optional)" name="applicationsCloseOn" type="date" defaultValue={isoDate(settings.applicationsCloseOn)} />
            </Grid>
            <TextAreaField label="Note shown on the form (optional)" name="applicationsNote" rows={2} defaultValue={settings.applicationsNote ?? ""} hint="e.g. interview dates, application fee and how to pay, requirements to bring" />
          </ActionForm>
        </CardContent>
      </Card>

      <nav aria-label="Application status" className="mb-3 flex flex-wrap gap-1.5">
        {APP_STATUS.map((t) => {
          const on = status === t.value;
          return (
            <Link key={t.value} href={link({ status: t.value })} aria-current={on ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${on ? "border-brand-700 bg-brand-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand-400"}`}>
              {t.label}<span className={`rounded-full px-1.5 text-xs ${on ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{countOf(t.value)}</span>
            </Link>
          );
        })}
      </nav>
      <form className="mb-4 flex flex-wrap items-end gap-2" action="/students/applications">
        <input type="hidden" name="status" value={status} />
        <select name="year" defaultValue={String(year)} aria-label="Entry year" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
          {[...new Set([settings.entryYear, ...years.map((y) => y.entryYear)])].sort((a, b) => b - a).map((y) => <option key={y}>{y}</option>)}
        </select>
        <select name="classId" defaultValue={classId ?? ""} aria-label="Class" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
          <option value="">S1 and S5</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input name="q" defaultValue={q ?? ""} placeholder="Name, reference, phone, school" className="h-9 w-64 rounded-md border border-slate-300 px-2 text-sm" />
        <Button type="submit" size="sm">Search</Button>
      </form>
      {status === "RECEIVED" && rows.length > 0 && <Alert className="mb-3">Open each application, check the documents, then <b>Invite for interview</b> (and call the parent) or decide.</Alert>}
      <Table>
        <THead><tr><TH>Ref.</TH><TH>Applicant</TH><TH>Class</TH><TH>Previous school · results</TH><TH>Parent</TH><TH>{status === "INVITED" ? "Interview" : "Received"}</TH></tr></THead>
        <tbody>
          {rows.map((a) => (
            <TR key={a.id}>
              <TD className="font-mono text-xs"><Link href={`/students/applications/${a.id}`} className="text-brand-700 hover:underline">{a.reference}</Link></TD>
              <TD><Link href={`/students/applications/${a.id}`} className="font-medium hover:underline">{a.lastName} {a.firstName}{a.otherNames ? ` ${a.otherNames}` : ""}</Link><span className="block text-xs text-slate-500">{a.gender === "MALE" ? "Male" : "Female"} · {ageOnEntry(a.dateOfBirth, a.entryYear)} yrs · {a.residence === "DAY" ? "Day" : "Boarding"}</span></TD>
              <TD>{a.schoolClass.code}{a.combination ? <span className="block text-xs text-slate-500">{a.combination.code}</span> : null}</TD>
              <TD className="text-sm">{a.previousSchool}<span className="block text-xs text-slate-500">{[a.examAggregate != null ? `Agg. ${a.examAggregate}` : null, a.examResults].filter(Boolean).join(" · ") || "—"}</span></TD>
              <TD className="text-sm">{a.guardianName}<a href={`tel:${a.guardianPhone.replace(/[^\d+]/g, "")}`} className="block text-xs text-brand-700 underline">{a.guardianPhone}</a></TD>
              <TD className="text-sm">{status === "INVITED" && a.interviewAt ? fmtInterview(a.interviewAt) : fmtDate(a.createdAt)}</TD>
            </TR>
          ))}
          {rows.length === 0 && <TR><TD colSpan={6} className="text-slate-500">No applications {status === "RECEIVED" ? "waiting" : `marked “${appStatusLabel(status)}”`} for {year}.{!settings.accepting && status === "RECEIVED" ? " Switch on “Accept online applications” above and share the link." : ""}</TD></TR>}
        </tbody>
      </Table>
    </>
  );
}
