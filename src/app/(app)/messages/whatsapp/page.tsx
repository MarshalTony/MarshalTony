import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { getSchool } from "@/server/school";
import { classTree } from "@/server/queries/lookups";
import { PageHeader, Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { WhatsAppBulk } from "@/components/whatsapp-bulk";
import { sp, type SP } from "@/components/data-table";
import { WA_TEMPLATES, greetName } from "@/lib/whatsapp";
import { kampalaToday } from "@/lib/register";
import { fmtDate, studentName } from "@/lib/utils";

export const metadata = { title: "WhatsApp parents" };

/** Click-to-WhatsApp for a class or stream (or today's absentees): one message, a button per parent. Free; sent from the school's own WhatsApp. */
export default async function WhatsAppParents({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("communication.send");
  const params = await searchParams;
  const classId = sp(params, "classId"), streamId = sp(params, "streamId");
  const who = sp(params, "who") === "absent" ? "absent" : "all";
  const today = kampalaToday();
  const [tree, school] = await Promise.all([classTree(), getSchool()]);
  const cls = tree.find((c) => c.id === classId);
  const ready = who === "absent" || !!classId;
  const students = ready ? await prisma.student.findMany({
    where: {
      status: "ACTIVE", ...(classId ? { classId } : {}), ...(streamId ? { streamId } : {}),
      ...(who === "absent" ? { attendance: { some: { date: new Date(`${today}T00:00:00Z`), status: "ABSENT" } } } : {}),
    },
    select: { id: true, firstName: true, lastName: true, otherNames: true, schoolClass: { select: { code: true, order: true } }, stream: { select: { name: true } },
      guardians: { orderBy: { isPrimary: "desc" }, take: 1, select: { guardian: { select: { id: true, fullName: true, phone: true } } } } },
    orderBy: [{ schoolClass: { order: "asc" } }, { stream: { name: "asc" } }, { lastName: "asc" }],
    take: 1500,
  }) : [];
  const rows = students.filter((s) => s.guardians[0]?.guardian.phone).map((s) => ({
    key: `${s.id}:${s.guardians[0].guardian.id}`, parent: greetName(s.guardians[0].guardian.fullName), phone: s.guardians[0].guardian.phone,
    student: studentName(s), first: s.firstName, cls: `${s.schoolClass.code} ${s.stream.name}`,
  }));
  const noParent = students.length - rows.length;
  return (
    <>
      <Link href="/messages" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Messages</Link>
      <PageHeader title="WhatsApp parents" description="Free: each button opens WhatsApp with the message ready for that parent — press Send in WhatsApp. Use the school's WhatsApp on this phone or computer (WhatsApp Web)." />
      <form className="mb-4 flex flex-wrap items-end gap-2" action="/messages/whatsapp">
        <select name="who" defaultValue={who} aria-label="Who" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
          <option value="all">All parents of…</option><option value="absent">Parents of learners absent today</option>
        </select>
        <select name="classId" defaultValue={classId ?? ""} aria-label="Class" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
          <option value="">{who === "absent" ? "All classes" : "Choose a class"}</option>
          {tree.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {cls && (
          <select name="streamId" defaultValue={streamId ?? ""} aria-label="Stream" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
            <option value="">All streams</option>
            {cls.streams.map((s) => <option key={s.id} value={s.id}>{cls.code} {s.name}</option>)}
          </select>
        )}
        <Button type="submit" size="sm">Show</Button>
      </form>
      {!ready ? <Alert>Choose a class (and stream), or “Parents of learners absent today”, then Show.</Alert> : (
        <>
          {noParent > 0 && <Alert tone="warn" className="mb-3">{noParent} learner(s) have no parent phone number — add one on their profile.</Alert>}
          <WhatsAppBulk rows={rows} school={school.name} date={fmtDate(new Date(`${today}T00:00:00Z`))}
            initial={who === "absent" ? WA_TEMPLATES.absence : WA_TEMPLATES.general} />
        </>
      )}
    </>
  );
}
