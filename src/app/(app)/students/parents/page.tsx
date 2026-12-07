import Link from "next/link";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { saveParentContacts } from "@/server/actions/students";
import { parentContactRows } from "@/server/parent-contacts";
import { ParentContactsGrid } from "@/components/parent-contacts-grid";
import { ScorePicker } from "@/components/score-picker";
import { Button } from "@/components/ui/button";
import { Alert, PageHeader } from "@/components/ui/card";
import { sp, type SP } from "@/components/data-table";

export const metadata = { title: "Parent contacts" };

export default async function ParentContactsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("guardians.manage");
  const q = await searchParams;
  const classes = await prisma.schoolClass.findMany({ where: { isActive: true }, include: { streams: { where: { isActive: true }, orderBy: { name: "asc" } } }, orderBy: { order: "asc" } });
  const cls = classes.find((c) => c.id === sp(q, "classId"));
  const stream = cls?.streams.find((s) => s.id === sp(q, "streamId"));
  const back = sp(q, "back");

  const header = (
    <PageHeader
      title="Parent contacts"
      description="Type or correct each learner's main parent: name, phone and email. Report cards are emailed to this parent and WhatsApp goes to this phone. Changed rows turn yellow; nothing is saved until you press Save."
      actions={<Button asChild variant="outline"><Link href={back?.startsWith("/") && !back.startsWith("//") ? back : "/students"}>Back</Link></Button>}
    />
  );
  const picker = (
    <ScorePicker fields={[
      { name: "classId", label: "Class", placeholder: "Select class", value: cls?.id, resets: ["streamId"], options: classes.map((c) => ({ value: c.id, label: c.name })) },
      { name: "streamId", label: "Stream (optional)", placeholder: "All streams", value: stream?.id, options: (cls?.streams ?? []).map((s) => ({ value: s.id, label: s.name })) },
    ]} />
  );
  if (!cls) return <>{header}{picker}<Alert>Select a class.</Alert></>;
  const rows = await parentContactRows({ classId: cls.id, streamId: stream?.id });
  return (
    <>
      {header}
      {picker}
      <p className="mb-2 text-xs text-slate-500">
        Changing a parent here changes them for all their children (brothers and sisters share one parent record). Typing a parent for a learner who has none adds them as the main contact.
        To add a second parent, open the learner&apos;s profile.
      </p>
      {rows.length ? <ParentContactsGrid action={saveParentContacts} rows={rows} /> : <Alert>No active learners in {cls.name}{stream ? ` ${stream.name}` : ""}.</Alert>}
    </>
  );
}
