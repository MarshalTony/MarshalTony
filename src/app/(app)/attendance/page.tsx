import { Download } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage, can } from "@/server/auth";
import { saveStaffAttendance, saveStudentAttendance } from "@/server/actions/attendance";
import { AttendanceGrid } from "@/components/attendance-grid";
import { FilterBar } from "@/components/filters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { Table, THead, TH, TR, TD, hrefWith, sp, type SP } from "@/components/data-table";
import { classTree, streamOptions } from "@/server/queries/lookups";
import { fmtDate, isoDate, studentName } from "@/lib/utils";
import { inTerm, kampalaTime, kampalaToday, weekdayOf } from "@/lib/register";
import { absentees, registerForDate } from "@/server/register";
import { getSchool } from "@/server/school";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { WA_TEMPLATES, fillMessage, greetName } from "@/lib/whatsapp";
import Link from "next/link";

export const metadata = { title: "Attendance" };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePage("attendance.take", "attendance.view", "attendance.staff");
  const params = await searchParams;
  const tabs = [
    can(user, "attendance.take") && ["take", "Take register"],
    can(user, "attendance.view") && ["today", "Today"],
    can(user, "attendance.view") && ["report", "Student reports"],
    can(user, "attendance.staff") && ["staff", "Staff attendance"],
  ].filter(Boolean) as [string, string][];
  const tab = sp(params, "tab") ?? tabs[0][0];
  const today = kampalaToday();
  const term = await prisma.term.findFirst({ where: { isCurrent: true } });
  const tree = await classTree();
  // Streams a plain teacher may register: class-teacher or allocated streams.
  let streams = streamOptions(tree);
  if (!can(user, "attendance.view", "students.manage") && user.staffId) {
    const [ct, al] = await Promise.all([
      prisma.stream.findMany({ where: { classTeacherId: user.staffId }, select: { id: true } }),
      prisma.teacherAllocation.findMany({ where: { staffId: user.staffId, academicYear: { isCurrent: true } }, select: { streamId: true } }),
    ]);
    const mine = new Set([...ct.map((s) => s.id), ...al.map((a) => a.streamId)]);
    streams = streams.filter((s) => mine.has(s.value));
  }
  const nav = (
    <div className="no-print mb-5 flex gap-1 border-b border-slate-200">
      {tabs.map(([k, l]) => <Link key={k} href={`/attendance?tab=${k}`} className={`border-b-2 px-3 py-2 text-sm ${tab === k ? "border-brand-700 font-medium text-brand-800" : "border-transparent text-slate-600"}`}>{l}</Link>)}
    </div>
  );

  // A class teacher's register opens on their own class.
  const myClass = user.staffId ? (await prisma.stream.findFirst({ where: { classTeacherId: user.staffId, isActive: true }, select: { id: true } }))?.id : undefined;
  const dateNote = (date: string) => (
    <p className="mb-3 text-sm text-slate-600">
      <b>{weekdayOf(date)}</b>{date === today ? " (today)" : ""}
      {!inTerm(date, term) && <span className="ml-2 text-amber-700">· outside {term?.name ?? "the term"} ({fmtDate(term?.startDate)} – {fmtDate(term?.endDate)})</span>}
    </p>
  );

  if (tab === "take") {
    const streamId = sp(params, "streamId") ?? (myClass && streams.some((s) => s.value === myClass) ? myClass : streams[0]?.value);
    const date = sp(params, "date") ?? today;
    const [status] = streamId ? await registerForDate(date, [streamId]) : [];
    const students = streamId ? await prisma.student.findMany({ where: { streamId, status: "ACTIVE" }, include: { attendance: { where: { date: new Date(`${date}T00:00:00Z`) } } }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }) : [];
    return (
      <>
        <PageHeader title="Attendance" />{nav}
        <FilterBar filters={[{ name: "streamId", label: "Stream", allowAll: false, value: streamId, options: streams }]}>
          <input type="hidden" name="tab" value="take" />
          <Input type="date" name="date" defaultValue={date} max={today} className="w-auto" aria-label="Date" />
        </FilterBar>
        {dateNote(date)}
        {status && (status.taken
          ? <Alert tone="success" className="mb-3">Register taken{status.takenBy ? ` by ${status.takenBy}` : ""} at {kampalaTime(status.takenAt!)} — {status.counts.present} present, {status.counts.absent} absent{status.counts.late ? `, ${status.counts.late} late` : ""}. You can still change it and save again.</Alert>
          : <Alert tone="warn" className="mb-3">Not taken yet for this day. Everyone starts as <b>P</b> (present) — tap <b>A</b> for those absent, then <b>Save register</b>.</Alert>)}
        {!streamId ? <Alert>You are not allocated to any stream.</Alert> : students.length === 0 ? <Alert>No active students in this stream.</Alert> : (
          <AttendanceGrid key={`${streamId}:${date}`} action={saveStudentAttendance} hidden={{ streamId, date }}
            rows={students.map((s) => ({ id: s.id, label: studentName(s), sub: s.admissionNo, status: s.attendance[0]?.status ?? null, remark: s.attendance[0]?.remark ?? null }))} />
        )}
      </>
    );
  }

  if (tab === "today") {
    const date = sp(params, "date") ?? today;
    const [regs, absent, schoolName] = await Promise.all([registerForDate(date), absentees(date), getSchool().then((x) => x.name)]);
    const taken = regs.filter((r) => r.taken);
    const tot = taken.reduce((a, r) => ({ learners: a.learners + r.learners, present: a.present + r.counts.present, absent: a.absent + r.counts.absent, late: a.late + r.counts.late, days: a.days + r.counts.days }), { learners: 0, present: 0, absent: 0, late: 0, days: 0 });
    const tiles: [string, string, string?][] = [
      ["Registers taken", `${taken.length} of ${regs.length}`, taken.length < regs.length ? "text-amber-700" : "text-emerald-700"],
      ["Present", tot.days ? `${tot.present} (${Math.round((tot.present / tot.days) * 100)}%)` : "—"],
      ["Absent", String(tot.absent), tot.absent ? "text-red-700" : undefined],
      ["Late", String(tot.late)],
    ];
    return (
      <>
        <PageHeader title="Attendance" />{nav}
        <FilterBar><input type="hidden" name="tab" value="today" /><Input type="date" name="date" defaultValue={date} max={today} className="w-auto" aria-label="Date" /></FilterBar>
        {dateNote(date)}
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map(([k, v, c]) => <Card key={k}><CardContent className="py-3"><p className="text-xs text-slate-500">{k}</p><p className={`text-xl font-semibold ${c ?? ""}`}>{v}</p></CardContent></Card>)}
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Registers by stream</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <THead><tr><TH>Stream</TH><TH>Taken</TH><TH>Present</TH><TH>Absent</TH><TH>Late</TH></tr></THead>
                <tbody>
                  {regs.map((r) => (
                    <TR key={r.streamId}>
                      <TD><span className="font-medium">{r.className} {r.streamName}</span><span className="block text-xs text-slate-500">{r.classTeacher ?? "No class teacher"} · {r.learners} learners</span></TD>
                      <TD>{r.taken ? <span className="text-emerald-700">✓ {kampalaTime(r.takenAt!)}<span className="block text-xs text-slate-500">{r.takenBy}</span></span> : <span className="font-medium text-amber-700">Not taken</span>}</TD>
                      <TD>{r.taken ? `${r.counts.present}${r.counts.pct !== null ? ` (${r.counts.pct}%)` : ""}` : "—"}</TD>
                      <TD className={r.counts.absent ? "font-semibold text-red-700" : ""}>{r.taken ? r.counts.absent : "—"}</TD>
                      <TD>{r.taken ? r.counts.late : "—"}</TD>
                    </TR>
                  ))}
                  {regs.length === 0 && <TR><TD colSpan={5} className="text-slate-500">No streams with active learners.</TD></TR>}
                </tbody>
              </Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Absent {date === today ? "today" : `on ${fmtDate(new Date(`${date}T00:00:00Z`))}`} ({absent.length})</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              {absent.some((a) => a.streak >= 3) && <Alert tone="warn" className="mb-3">{absent.filter((a) => a.streak >= 3).length} learner(s) absent 3 or more days in a row — follow up with the parent.</Alert>}
              <Table>
                <THead><tr><TH>Learner</TH><TH>Days in a row</TH><TH>Parent</TH></tr></THead>
                <tbody>
                  {absent.map((a) => (
                    <TR key={a.id}>
                      <TD><Link href={`/students/${a.id}`} className="font-medium text-brand-700 hover:underline">{studentName(a)}</Link><span className="block text-xs text-slate-500">{a.schoolClass.code} {a.stream.name} · {a.admissionNo}{a.remark ? ` · ${a.remark}` : ""}</span></TD>
                      <TD className={a.streak >= 3 ? "font-semibold text-red-700" : ""}>{a.streak}</TD>
                      <TD>{a.guardian ? <>{a.guardian.fullName}<a href={`tel:${a.guardian.phone}`} className="block text-xs text-brand-700 underline">{a.guardian.phone}</a>
                        <WhatsAppLink compact phone={a.guardian.phone} text={fillMessage(WA_TEMPLATES.absence, { parent: greetName(a.guardian.fullName), school: schoolName, first: a.firstName, class: `${a.schoolClass.code} ${a.stream.name}`, date: fmtDate(new Date(`${date}T00:00:00Z`)) })} /></> : <span className="text-slate-400">No parent recorded</span>}</TD>
                    </TR>
                  ))}
                  {absent.length === 0 && <TR><TD colSpan={3} className="text-slate-500">{taken.length ? "Nobody marked absent." : "No registers taken yet."}</TD></TR>}
                </tbody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  if (tab === "report") {
    const streamId = sp(params, "streamId") ?? streams[0]?.value;
    const from = sp(params, "from") ?? (term ? isoDate(term.startDate) : isoDate(new Date(Date.now() - 30 * 86400_000)));
    const to = sp(params, "to") ?? today;
    const rows = streamId ? await prisma.studentAttendance.groupBy({ by: ["studentId", "status"], where: { streamId, date: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) } }, _count: true }) : [];
    const students = streamId ? await prisma.student.findMany({ where: { streamId, status: "ACTIVE" }, orderBy: { lastName: "asc" } }) : [];
    const c = (id: string, st: string) => rows.find((r) => r.studentId === id && r.status === st)?._count ?? 0;
    return (
      <>
        <PageHeader title="Attendance" />{nav}
        <FilterBar filters={[{ name: "streamId", label: "Stream", allowAll: false, value: streamId, options: streams }]}>
          <input type="hidden" name="tab" value="report" />
          <Input type="date" name="from" defaultValue={from} className="w-auto" aria-label="From" />
          <Input type="date" name="to" defaultValue={to} className="w-auto" aria-label="To" />
        </FilterBar>
        <div className="mb-3 flex justify-end gap-2">
          {["pdf", "xlsx"].map((f) => <Button key={f} asChild size="sm" variant="outline"><a href={hrefWith("/api/reports/attendance", params, { streamId, from, to, format: f })} target="_blank"><Download />{f.toUpperCase()}</a></Button>)}
        </div>
        <Table>
          <THead><tr><TH>Student</TH><TH>Present</TH><TH>Late</TH><TH>Absent</TH><TH>Excused</TH><TH>Attendance %</TH></tr></THead>
          <tbody>
            {students.map((s) => {
              const p = c(s.id, "PRESENT"), l = c(s.id, "LATE"), a = c(s.id, "ABSENT"), e = c(s.id, "EXCUSED");
              const tot = p + l + a + e;
              const pct = tot ? ((p + l) / tot) * 100 : null;
              return <TR key={s.id}><TD>{studentName(s)}</TD><TD>{p}</TD><TD>{l}</TD><TD className={a ? "font-semibold text-red-700" : ""}>{a}</TD><TD>{e}</TD><TD>{pct === null ? "—" : `${pct.toFixed(0)}%`}</TD></TR>;
            })}
          </tbody>
        </Table>
      </>
    );
  }

  // staff
  const date = sp(params, "date") ?? today;
  const month = date.slice(0, 7);
  const [staff, monthly] = await Promise.all([
    prisma.staff.findMany({ where: { status: { in: ["ACTIVE", "ON_LEAVE"] } }, include: { attendance: { where: { date: new Date(`${date}T00:00:00Z`) } } }, orderBy: { lastName: "asc" } }),
    prisma.staffAttendance.groupBy({ by: ["staffId", "status"], where: { date: { gte: new Date(`${month}-01T00:00:00Z`), lt: new Date(new Date(`${month}-01T00:00:00Z`).setUTCMonth(new Date(`${month}-01T00:00:00Z`).getUTCMonth() + 1)) } }, _count: true }),
  ]);
  const mc = (id: string, st: string) => monthly.find((r) => r.staffId === id && r.status === st)?._count ?? 0;
  return (
    <>
      <PageHeader title="Attendance" />{nav}
      <FilterBar><input type="hidden" name="tab" value="staff" /><Input type="date" name="date" defaultValue={date} max={today} className="w-auto" aria-label="Date" /></FilterBar>
      <div className="grid gap-5 xl:grid-cols-2">
        <AttendanceGrid action={saveStaffAttendance} hidden={{ date }} withTime
          rows={staff.map((s) => ({ id: s.id, label: `${s.lastName} ${s.firstName}`, sub: s.designation, status: s.attendance[0]?.status ?? null, remark: s.attendance[0]?.remark ?? null, timeIn: s.attendance[0]?.timeIn }))} />
        <Card>
          <CardHeader><CardTitle>Monthly summary — {month}</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <THead><tr><TH>Staff</TH><TH>Present</TH><TH>Late</TH><TH>Absent</TH><TH>Excused</TH></tr></THead>
              <tbody>{staff.map((s) => <TR key={s.id}><TD>{s.lastName} {s.firstName}</TD><TD>{mc(s.id, "PRESENT")}</TD><TD>{mc(s.id, "LATE")}</TD><TD>{mc(s.id, "ABSENT")}</TD><TD>{mc(s.id, "EXCUSED")}</TD></TR>)}</tbody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
