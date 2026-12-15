import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Download, Upload, UserPlus, ArrowUpCircle, Table2, Camera, ClipboardCheck, ShieldCheck, BarChart3, Flag, Zap, UserCheck, PenLine, Inbox, IdCard, Contact } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage, can } from "@/server/auth";
import { classTree } from "@/server/queries/lookups";
import { Alert, PageHeader, StatusBadge } from "@/components/ui/card";
import { StudentFilters } from "@/components/student-filters";
import { PrintListDialog } from "@/components/print-list-dialog";
import { Pagination, SortTH, Table, THead, TH, TR, TD, hrefWith, pageParams, sortParams, sp, type SP } from "@/components/data-table";
import { studentName } from "@/lib/utils";
import { MISSING_OPTIONS, studentWhere } from "@/server/queries/students";
import { changeStudentStatus, deleteStudent, deleteStudentPermanently, restoreStudent } from "@/server/actions/students";
import { ConfirmAction } from "@/components/forms";
import { STUDENT_STATUS_TABS, statusLabel } from "@/lib/student-status";
import { fmtDate } from "@/lib/utils";
import { RowActions } from "@/components/row-actions";
import { MenuButton } from "@/components/menu-button";

export const metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePage("students.view");
  const params = await searchParams;
  const { page, pageSize, skip, take } = pageParams(params);
  const sort = sortParams(params, ["admissionNo", "lastName", "class"] as const, "lastName");
  const orderBy: Prisma.StudentOrderByWithRelationInput[] =
    sort.field === "class" ? [{ schoolClass: { order: sort.dir } }, { lastName: "asc" }] : [{ [sort.field]: sort.dir }];
  const where = studentWhere(params);
  const status = sp(params, "status") ?? "ACTIVE";
  // Counts per status with the other filters applied (class, stream, search…).
  const { status: _omit, page: _p, ...rest } = params; // eslint-disable-line @typescript-eslint/no-unused-vars
  const [statusCounts, students, total, tree, subjects, combinations, bySex, byResidence, houses, clubs] = await Promise.all([
    // studentWhere's last condition is the status one: drop it to count every status.
    prisma.student.groupBy({ by: ["status"], where: { AND: (studentWhere({ ...rest, status: "ALL" }).AND as Prisma.StudentWhereInput[]).slice(0, -1) }, _count: true }),
    prisma.student.findMany({ where, orderBy, skip, take, include: { schoolClass: true, stream: true } }),
    prisma.student.count({ where }),
    classTree(),
    prisma.subject.findMany({ where: { isActive: true }, orderBy: [{ level: "asc" }, { name: "asc" }], select: { id: true, name: true, level: true } }),
    prisma.subjectCombination.findMany({ where: { isActive: true }, orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    prisma.student.groupBy({ by: ["gender"], where, _count: true }),
    prisma.student.groupBy({ by: ["residence"], where, _count: true }),
    prisma.house.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.club.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const n = (rows: { _count: number }[], pick: (r: any) => boolean) => rows.find(pick)?._count ?? 0;
  const countOf = (st: string) => statusCounts.find((r) => r.status === st)?._count ?? 0;
  const tabHref = (st: string) => { const q = new URLSearchParams(Object.entries(rest).filter(([, v]) => typeof v === "string") as [string, string][]); if (st !== "ACTIVE") q.set("status", st); return `/students${q.toString() ? `?${q}` : ""}`; };
  const inactive = status !== "ACTIVE";
  const plural = (k: number, word: string) => `${k.toLocaleString()} ${word}${k === 1 ? "" : "s"}`;
  const summary = [
    `${total.toLocaleString()} student${total === 1 ? "" : "s"}`,
    `${plural(n(bySex, (r) => r.gender === "MALE"), "boy")} · ${plural(n(bySex, (r) => r.gender === "FEMALE"), "girl")}`,
    `${n(byResidence, (r) => r.residence === "DAY")} day · ${n(byResidence, (r) => r.residence === "BOARDING")} boarding`,
  ];
  const manage = can(user, "students.manage");
  const classQ = sp(params, "classId") ? `?classId=${sp(params, "classId")}` : "";
  return (
    <>
      <PageHeader
        title="Students"
        description="Search and filter the student register. The Excel export uses the same filters."
        actions={
          <>
            <PrintListDialog total={total} canContacts={can(user, "students.manage", "guardians.manage") || can(user, "attendance.take")} canIdCards={can(user, "students.manage")} classes={tree} />
            <MenuButton label="Reports" icon={<BarChart3 />} items={[
              { href: "/students/statistics", label: "Statistics", hint: "Enrolment by class, age and sex (EMIS)", icon: <BarChart3 /> },
              { href: "/students/data-check", label: "Data check", hint: "Missing or wrong records, with fixes", icon: <ShieldCheck /> },
              { href: hrefWith("/api/export/students", params, {}), label: "Export to Excel", hint: "The list below, with its filters", icon: <Download />, external: true },
            ]} />
            <MenuButton label="Manage" icon={<Table2 />} items={[
              ...(manage ? [{ href: `/students/bulk${classQ}`, label: "Bulk edit", hint: "Change many students of a class at once", icon: <Table2 /> }] : []),
              ...(manage ? [{ href: `/students/photos${classQ}`, label: "Photos", hint: "Add or change passport photos", icon: <Camera /> }] : []),
              ...(can(user, "guardians.manage") ? [{ href: `/students/parents${classQ}`, label: "Parent contacts", hint: "Parents' names, phones and emails for a class", icon: <Contact /> }] : []),
              ...(manage ? [{ href: `/students/signatures${classQ}`, label: "Signatures", hint: "Students sign once for their ID cards", icon: <PenLine /> }] : []),
              ...(manage ? [{ href: `/students/id-cards${classQ}`, label: "ID card check", hint: "Who still needs a card — print just those", icon: <IdCard /> }] : []),
              { href: "/students/groups", label: "Clubs & Houses", hint: "Members of each house and club", icon: <Flag /> },
              { href: "/students/confirm", label: "Confirm students", hint: "Who has reported this term", icon: <UserCheck /> },
              { href: `/students/clearance${classQ}`, label: "Clearance & leaving", hint: "Clearance board and leaving documents", icon: <ClipboardCheck /> },
              ...(manage ? [
                { href: "/students/promote/all", label: "Promote all classes", hint: "Move the whole school up one class at once", icon: <ArrowUpCircle /> },
                { href: "/students/promote", label: "Promote one class", hint: "Promote, repeat or graduate class by class", icon: <ArrowUpCircle /> },
              ] : []),
            ]} />
            {(manage || can(user, "students.import")) && (
              <MenuButton label="Add students" icon={<UserPlus />} variant="default" items={[
                ...(manage ? [{ href: "/students/new", label: "Register one student", hint: "Full form with parent and photo", icon: <UserPlus /> }] : []),
                ...(manage ? [{ href: "/students/quick", label: "Quick registration", hint: "A whole class list, typed or pasted", icon: <Zap /> }] : []),
                ...(manage ? [{ href: "/students/applications", label: "Online applications", hint: "New S1 / S5 applicants from the website", icon: <Inbox /> }] : []),
                ...(can(user, "students.import") ? [{ href: "/imports?kind=students", label: "Import from Excel", hint: "Many classes at once from a template", icon: <Upload /> }] : []),
              ]} />
            )}
          </>
        }
      />
      {sp(params, "deleted") === "1" && <Alert tone="success" className="mb-4">The student was moved to <Link className="underline" href="/students?status=DELETED">Deleted</Link> — you can restore them from there.</Alert>}
      <nav aria-label="Student status" className="mb-3 flex flex-wrap gap-1.5">
        {STUDENT_STATUS_TABS.filter((t) => t.value !== "DELETED" || manage).map((t) => {
          const on = status === t.value;
          return (
            <Link key={t.value} href={tabHref(t.value)} aria-current={on ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${on ? "border-brand-700 bg-brand-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand-400"}`}>
              {t.label}<span className={`rounded-full px-1.5 text-xs ${on ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{countOf(t.value).toLocaleString()}</span>
            </Link>
          );
        })}
      </nav>
      {status === "DELETED" && <Alert className="mb-3">Deleted students are hidden from every list, mark sheet, report and count, but nothing is erased. <b>Restore</b> brings a student back as before. <b>Delete permanently</b> is only possible for a record with no marks, fees or other history (entered by mistake).</Alert>}
      <StudentFilters
        classes={tree.map((c) => ({ id: c.id, name: c.name, level: c.level, streams: c.streams }))}
        subjects={subjects.map((x) => ({ value: x.id, label: `${x.name} (${x.level === "O_LEVEL" ? "O" : "A"})`, level: x.level }))}
        combinations={combinations.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
        missing={MISSING_OPTIONS}
        houses={houses.map((h) => ({ value: h.id, label: h.name }))}
        clubs={clubs.map((c) => ({ value: c.id, label: c.name }))}
        statuses={[...STUDENT_STATUS_TABS.filter((t) => t.value !== "DELETED" || manage), { value: "ALL", label: "Any status (not deleted)" }]}
      />
      <p className="mb-2 text-sm text-slate-600">{summary.join("  ·  ")}</p>
      <Table>
        <THead>
          <tr>
            <SortTH label="Adm. No." field="admissionNo" base="/students" params={params} />
            <SortTH label="Name" field="lastName" base="/students" params={params} />
            <SortTH label="Class" field="class" base="/students" params={params} />
            <TH>Gender</TH><TH>Residence</TH><TH>Status</TH>{inactive && <TH>{status === "DELETED" ? "Deleted on" : "Left on / reason"}</TH>}<TH className="text-right">Actions</TH>
          </tr>
        </THead>
        <tbody>
          {students.map((s) => (
            <TR key={s.id}>
              <TD className="whitespace-nowrap font-mono text-xs">{s.admissionNo}</TD>
              <TD><Link href={`/students/${s.id}`} className="font-medium text-brand-800 hover:underline">{studentName(s)}</Link></TD>
              <TD className="whitespace-nowrap">{s.schoolClass.code} {s.stream.name}</TD>
              <TD>{s.gender === "MALE" ? "M" : "F"}</TD>
              <TD>{s.residence === "DAY" ? "Day" : "Boarding"}</TD>
              <TD><StatusBadge status={s.status} />{statusLabel(s.status).toUpperCase() !== s.status && <span className="ml-1 text-xs text-slate-500">{statusLabel(s.status)}</span>}</TD>
              {inactive && <TD className="text-xs text-slate-600">{s.status === "DELETED" ? fmtDate(s.deletedAt) : <>{fmtDate(s.exitDate)}{s.exitReason ? <span className="block text-slate-500">{s.exitReason}</span> : null}</>}</TD>}
              <TD>
                {manage && s.status === "DELETED" ? (
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <ConfirmAction action={restoreStudent} fields={{ id: s.id }} label="Restore" size="sm" confirm={`Restore ${studentName(s)} (${s.admissionNo})? They come back as ${statusLabel(s.statusBeforeDelete ?? "ACTIVE").toLowerCase()} with all their records.`} />
                    <ConfirmAction action={deleteStudentPermanently} fields={{ id: s.id }} label="Delete permanently" size="sm" variant="destructive" confirm={`Erase ${studentName(s)} (${s.admissionNo}) for good? This cannot be undone. Only records with no marks, fees or other history can be erased.`} />
                  </div>
                ) : manage && s.status !== "ACTIVE" ? (
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <ConfirmAction action={changeStudentStatus} fields={{ id: s.id, status: "ACTIVE" }} label="Re-activate" size="sm" variant="outline" confirm={`Make ${studentName(s)} (${s.admissionNo}) an active student again? They return to class lists, mark sheets and reports.`} />
                    <RowActions label={studentName(s)} viewHref={`/students/${s.id}`} />
                  </div>
                ) : (
                <RowActions
                  label={studentName(s)}
                  viewHref={`/students/${s.id}`}
                  editHref={manage ? `/students/${s.id}/edit` : undefined}
                  deleteAction={manage ? deleteStudent : undefined}
                  deleteFields={{ id: s.id }}
                  deleteConfirm={`Delete ${studentName(s)} (${s.admissionNo})? They are removed from every list, but you can restore them from Students → Deleted if it was a mistake. For a student who left the school, use Change status (Left school / Transferred) on their profile instead.`}
                />
                )}
              </TD>
            </TR>
          ))}
          {students.length === 0 && <TR><TD colSpan={inactive ? 8 : 7} className="py-8 text-center text-slate-500">No students match these filters.</TD></TR>}
        </tbody>
      </Table>
      <Pagination base="/students" params={params} total={total} page={page} pageSize={pageSize} />
    </>
  );
}
