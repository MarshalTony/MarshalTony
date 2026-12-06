import Link from "next/link";
import { Camera, CheckCircle2, IdCard, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage, can } from "@/server/auth";
import { staffCardStatus, studentCardStatus } from "@/server/id-card-check";
import { classTree } from "@/server/queries/lookups";
import { Alert, Card, CardContent, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, THead, TH, TR, TD, sp, type SP } from "@/components/data-table";
import { CARD_NEED_LABEL, cancelledLabel, cardDate, type CardNeed } from "@/lib/id-card";
import { studentName } from "@/lib/utils";

export const metadata = { title: "ID card check" };

/** "Who still needs an ID card": students and staff without a valid printed card, with a button to print exactly those. */
const SHOW = [
  { value: "need", label: "Need a card" },
  { value: "NEVER", label: "Never printed" },
  { value: "REPLACE", label: "Lost / damaged" },
  { value: "EXPIRED", label: "Expired" },
  { value: "nophoto", label: "Need a card but no photo" },
  { value: "OK", label: "Valid card" },
  { value: "all", label: "Everyone" },
] as const;
type Show = (typeof SHOW)[number]["value"];
type Row = { id: string; need: CardNeed; hasPhoto: boolean; current: { firstIssuedAt: Date; validUntil: Date | null } | null; last: { cancelledAt: Date | null; cancelReason: string | null; validUntil: Date | null } | null };

function matches(r: Row, show: Show) {
  if (show === "all") return true;
  if (show === "need") return r.need !== "OK";
  if (show === "nophoto") return r.need !== "OK" && !r.hasPhoto;
  return r.need === show;
}

function cardText(r: Row) {
  if (r.need === "OK" && r.current) return <span className="text-emerald-700">Issued {cardDate(r.current.firstIssuedAt)} · valid until {cardDate(r.current.validUntil)}</span>;
  if (r.need === "EXPIRED") return <span className="text-amber-700">Expired {cardDate(r.current?.validUntil ?? r.last?.validUntil)}</span>;
  if (r.need === "REPLACE") return <span className="text-red-700">Old card {cancelledLabel(r.last?.cancelReason ?? null)} {cardDate(r.last?.cancelledAt)}</span>;
  return <span className="text-slate-400">—</span>;
}

export default async function IdCardCheck({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePage("students.manage", "staff.manage");
  const params = await searchParams;
  const canStudents = can(user, "students.manage"), canStaff = can(user, "staff.manage");
  const tab = sp(params, "tab") === "staff" && canStaff ? "staff" : canStudents ? "students" : "staff";
  const show = (SHOW.find((s) => s.value === sp(params, "show"))?.value ?? "need") as Show;
  const classId = sp(params, "classId"), streamId = sp(params, "streamId"), departmentId = sp(params, "departmentId");

  const tree = tab === "students" ? await classTree() : [];
  const depts = tab === "staff" ? await prisma.department.findMany({ orderBy: { name: "asc" } }) : [];
  const cls = tree.find((c) => c.id === classId);
  const rows: (Row & { name: string; sub: string; place: string; photoHref: string; noDob?: boolean; classId?: string })[] = tab === "students"
    ? (await studentCardStatus({ status: "ACTIVE", ...(classId ? { classId } : {}), ...(streamId ? { streamId } : {}) })).map((s) => ({
      ...s, name: studentName(s), sub: s.admissionNo, place: `${s.schoolClass.code} ${s.stream.name}`, photoHref: `/students/${s.id}`, noDob: !s.hasDob,
    }))
    : (await staffCardStatus({ status: { in: ["ACTIVE", "ON_LEAVE"] }, ...(departmentId ? { departmentId } : {}) })).map((s) => ({
      ...s, name: `${s.lastName} ${s.firstName}`, sub: s.staffNo, place: s.department?.name ?? s.designation, photoHref: `/staff/${s.id}/edit`,
    }));
  const count = (sh: Show) => rows.filter((r) => matches(r, sh)).length;
  const shown = rows.filter((r) => matches(r, show));
  const ready = rows.filter((r) => r.need !== "OK" && r.hasPhoto).length;
  const noPhoto = count("nophoto");
  // The card prints "Born —" when there is no date of birth (owner 2026-12-06).
  const noDob = rows.filter((r) => r.noDob && r.need !== "OK").length;
  const qs = (over: Record<string, string | undefined>) => `/students/id-cards?${new URLSearchParams(Object.entries({ tab, show, classId, streamId, departmentId, ...over }).filter(([, v]) => v) as [string, string][])}`;
  const printBase = tab === "students"
    ? `/api/pdf/id-cards?${new URLSearchParams(Object.entries({ need: "1", status: "ACTIVE", classId, streamId }).filter(([, v]) => v) as [string, string][])}`
    : `/api/pdf/staff-id-cards?${new URLSearchParams(Object.entries({ need: "1", status: "ACTIVE", departmentId }).filter(([, v]) => v) as [string, string][])}`;
  const what = tab === "students" ? (cls ? `${cls.name}${streamId ? ` ${cls.streams.find((s) => s.id === streamId)?.name ?? ""}` : ""}` : "the whole school") : "staff";

  return (
    <>
      <PageHeader title="ID card check" description="Who still needs an ID card — never printed, lost or damaged, or expired — and print exactly those." />
      {canStudents && canStaff && (
        <div className="no-print mb-4 flex gap-1 border-b border-slate-200">
          {(["students", "staff"] as const).map((t) => <Link key={t} href={`/students/id-cards?tab=${t}`} className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t ? "border-brand-700 font-medium text-brand-800" : "border-transparent text-slate-600"}`}>{t === "students" ? "Students" : "Staff"}</Link>)}
        </div>
      )}

      <form className="mb-4 flex flex-wrap items-end gap-2" action="/students/id-cards">
        <input type="hidden" name="tab" value={tab} /><input type="hidden" name="show" value={show} />
        {tab === "students" ? (
          <>
            <select name="classId" defaultValue={classId ?? ""} aria-label="Class" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
              <option value="">All classes</option>
              {tree.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {cls && (
              <select name="streamId" defaultValue={streamId ?? ""} aria-label="Stream" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
                <option value="">All streams</option>
                {cls.streams.map((s) => <option key={s.id} value={s.id}>{cls.code} {s.name}</option>)}
              </select>
            )}
          </>
        ) : (
          <select name="departmentId" defaultValue={departmentId ?? ""} aria-label="Department" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
            <option value="">All departments</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
        <Button type="submit" size="sm" variant="outline">Show</Button>
      </form>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { k: "OK" as Show, label: "Have a valid card", n: count("OK"), c: "text-emerald-700" },
          { k: "need" as Show, label: "Need a card", n: count("need"), c: count("need") ? "text-amber-700" : "text-emerald-700" },
          { k: "need" as Show, label: "Ready to print (photo in)", n: ready, c: "" },
          { k: "nophoto" as Show, label: "Need a photo first", n: noPhoto, c: noPhoto ? "text-red-700" : "" },
        ].map((t) => (
          <Link key={t.label} href={qs({ show: t.k })}><Card className="hover:border-brand-400"><CardContent className="py-3"><p className="text-xs text-slate-500">{t.label}</p><p className={`text-2xl font-semibold ${t.c}`}>{t.n}</p></CardContent></Card></Link>
        ))}
      </div>

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-center gap-3 py-3">
          <IdCard className="h-6 w-6 text-brand-700" />
          <p className="min-w-0 flex-1 text-sm">
            {ready
              ? <><b>{ready}</b> {tab === "students" ? "student" : "staff"}{ready === 1 ? "" : tab === "students" ? "s" : ""} in {what} need a card and have a photo — print just those.{noPhoto ? <> {noPhoto} more need a photo first.</> : null}</>
              : count("need") ? <>Everyone who needs a card in {what} is still missing a photo — add photos first.</> : <>Everyone in {what} has a valid card.</>}
          </p>
          {ready > 0 && (
            <>
              <Button asChild size="sm"><a href={`${printBase}&layout=card`} target="_blank"><IdCard />Print {ready} — card size</a></Button>
              <Button asChild size="sm" variant="outline"><a href={`${printBase}&layout=sheet`} target="_blank">8 per A4 sheet</a></Button>
            </>
          )}
          {noPhoto > 0 && tab === "students" && cls && <Button asChild size="sm" variant="outline"><Link href={`/students/photos?classId=${cls.id}${streamId ? `&streamId=${streamId}` : ""}&show=missing`}><Camera />Add photos</Link></Button>}
        </CardContent>
      </Card>

      {tab === "students" && noDob > 0 && (
        <Alert tone="warn" className="mb-4">
          <b>{noDob}</b> {noDob === 1 ? "student who needs a card has" : "students who need a card have"} <b>no date of birth</b> — {noDob === 1 ? "the card" : "their cards"} would print “Born —”.{" "}
          {cls ? <Link className="font-medium underline" href={`/students/bulk?classId=${cls.id}`}>Add the dates in Bulk edit for {cls.name}</Link> : <>Choose a class above, then add the dates in Bulk edit.</>}
        </Alert>
      )}

      <nav aria-label="Show" className="mb-3 flex flex-wrap gap-1.5">
        {SHOW.map((t) => {
          const on = show === t.value;
          return (
            <Link key={t.value} href={qs({ show: t.value })} aria-current={on ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${on ? "border-brand-700 bg-brand-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand-400"}`}>
              {t.label}<span className={`rounded-full px-1.5 text-xs ${on ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{count(t.value)}</span>
            </Link>
          );
        })}
      </nav>
      {tab === "students" && !classId && rows.length > 600 && <Alert className="mb-3">Printing is limited to 600 cards at a time — choose a class first.</Alert>}

      <Table>
        <THead><tr><TH>#</TH><TH>{tab === "students" ? "Student" : "Staff member"}</TH><TH>{tab === "students" ? "Class" : "Department / position"}</TH><TH>Photo</TH><TH>Card</TH><TH>Status</TH></tr></THead>
        <tbody>
          {shown.map((r, i) => (
            <TR key={r.id}>
              <TD className="text-slate-400">{i + 1}</TD>
              <TD><Link href={tab === "students" ? `/students/${r.id}` : `/staff/${r.id}`} className="font-medium hover:underline">{r.name}</Link><span className="block font-mono text-xs text-slate-500">{r.sub}</span>{r.noDob && <span className="block text-xs text-amber-700">No date of birth</span>}</TD>
              <TD>{r.place}</TD>
              <TD>{r.hasPhoto ? <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label="Has a photo" /> : <Link href={r.photoHref} className="inline-flex items-center gap-1 text-sm text-red-700 underline"><XCircle className="h-4 w-4" />Add photo</Link>}</TD>
              <TD className="text-sm">{cardText(r)}</TD>
              <TD className="text-sm">{r.need === "OK" ? "✓" : <span className={r.hasPhoto ? "font-medium text-amber-700" : "text-red-700"}>{CARD_NEED_LABEL[r.need]}{r.hasPhoto ? "" : " · photo missing"}</span>}</TD>
            </TR>
          ))}
          {shown.length === 0 && <TR><TD colSpan={6} className="text-slate-500">Nobody here.</TD></TR>}
        </tbody>
      </Table>
    </>
  );
}
