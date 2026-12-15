import Link from "next/link";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { promoteAllStudents } from "@/server/actions/students";
import { previewPromoteAllNow } from "@/server/promote-all";
import { UserError } from "@/server/action";
import { ActionForm } from "@/components/forms";
import { Alert, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, THead, TH, TR, TD, sp, type SP } from "@/components/data-table";

export const metadata = { title: "Promote all classes" };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default async function PromoteAllPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("students.manage");
  const params = await searchParams;
  const [years, current] = await Promise.all([
    prisma.academicYear.findMany({ orderBy: { startDate: "asc" } }),
    prisma.academicYear.findFirst({ where: { isCurrent: true } }),
  ]);
  const later = current ? years.filter((y) => y.startDate > current.startDate) : [];
  const toYearId = sp(params, "toYearId") ?? later[0]?.id;
  const continueToNextLevel = sp(params, "continue") === "1";
  const streamMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) if (k.startsWith("map.") && typeof v === "string" && v) streamMap[k.slice(4)] = v;

  let preview: Awaited<ReturnType<typeof previewPromoteAllNow>> | null = null;
  let error: string | null = null;
  if (current && toYearId) {
    try { preview = await previewPromoteAllNow(toYearId, { continueToNextLevel, streamMap }); }
    catch (e) { if (e instanceof UserError) error = e.message; else throw e; }
  }
  const levelEnd = preview?.classes.find((c) => c.levelEnd);

  return (
    <>
      <PageHeader
        title="Promote all classes"
        description="Move every class up one class into the new academic year in one go: S1 → S2, S2 → S3 and so on. Last year's class stays in each student's history."
        actions={<Button asChild variant="outline"><Link href="/students/promote">One class at a time</Link></Button>}
      />
      {!current && <Alert tone="warn" className="mb-4">Set the current academic year in Settings → Years &amp; terms first.</Alert>}
      {current && later.length === 0 && <Alert tone="warn" className="mb-4">Create the next academic year in Settings → Years &amp; terms first.</Alert>}
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      {preview && (
        <div className="space-y-4">
          <Alert tone="info">
            Students who will <b>repeat</b> a class: mark them on <Link href="/students/promote" className="underline">One class at a time</Link> (Repeat) first.
            This button then moves everyone else and leaves them where they are. Do this while {preview.fromYear.name} is still the current year;
            switch to {preview.toYear.name} in Settings → Years &amp; terms afterwards.
          </Alert>

          <form method="get" className="space-y-4">
            <Card>
              <CardHeader><CardTitle>1. Check where each class goes</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    From {preview.fromYear.name} into
                    <Select name="toYearId" defaultValue={preview.toYear.id} className="h-9 w-32">
                      {later.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                    </Select>
                  </label>
                  {levelEnd && (
                    <label className="flex items-center gap-2">
                      <input type="checkbox" name="continue" value="1" defaultChecked={continueToNextLevel} className="h-4 w-4" />
                      {levelEnd.className} students move on to the next class (instead of completing school)
                    </label>
                  )}
                </div>
                {preview.classes.length === 0 ? (
                  <p className="text-sm text-slate-600">Nobody is left to promote.</p>
                ) : (
                  <Table>
                    <THead><tr><TH>Class now</TH><TH className="text-right">Students</TH><TH>In {preview.toYear.name}</TH><TH>Streams</TH></tr></THead>
                    <tbody>
                      {preview.classes.map((c) => (
                        <TR key={c.classId}>
                          <TD className="font-medium">{c.className}</TD>
                          <TD className="text-right tabular-nums">{c.count}</TD>
                          <TD>{c.action === "PROMOTE" ? c.toClassName : <span className="text-amber-700">Complete school (leave as Completed)</span>}</TD>
                          <TD>
                            {c.action === "COMPLETE" ? <span className="text-slate-500">—</span> : (
                              <ul className="space-y-1">
                                {c.streams.map((s) => (
                                  <li key={s.fromStreamId} className="flex flex-wrap items-center gap-2">
                                    <span>{s.fromStreamName} ({s.count}) →</span>
                                    {s.byCombination > 0 && <span className="text-slate-600">{s.needStream ? `${s.byCombination} by combination (Arts / Sciences), the rest to` : "stream by combination (Arts / Sciences)"}</span>}
                                    {s.needStream > 0 && (
                                      <Select name={`map.${s.fromStreamId}`} defaultValue={s.toStreamId ?? ""} className={`h-8 w-36 ${s.toStreamId ? "" : "border-red-400"}`} aria-label={`Stream in ${c.toClassName} for ${c.className} ${s.fromStreamName}`}>
                                        <option value="">Choose…</option>
                                        {(preview.nextStreams[c.toClassId!] ?? []).map((x) => <option key={x.id} value={x.id}>{c.toClassName} {x.name}</option>)}
                                      </Select>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </TD>
                        </TR>
                      ))}
                    </tbody>
                  </Table>
                )}
                <Button type="submit" variant="outline">Update the preview</Button>
              </CardContent>
            </Card>
          </form>

          <Card>
            <CardHeader><CardTitle>2. Promote</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {preview.moves.length > 0 && (
                <p>
                  <b>{plural(preview.promote, "student")}</b> move up into {preview.toYear.name}
                  {preview.complete > 0 && <>; <b>{plural(preview.complete, "student")}</b> complete school</>}.
                </p>
              )}
              {(preview.alreadyInNewYear > 0 || preview.notEnrolled > 0 || preview.suspended > 0) && (
                <ul className="list-disc space-y-1 pl-5 text-slate-600">
                  {preview.alreadyInNewYear > 0 && <li>{plural(preview.alreadyInNewYear, "student")} already enrolled in {preview.toYear.name} (promoted or repeating): left as they are.</li>}
                  {preview.notEnrolled > 0 && <li>{plural(preview.notEnrolled, "active student")} not enrolled in {preview.fromYear.name}: not moved. See <Link href="/students/data-check" className="underline">Data check</Link>.</li>}
                  {preview.suspended > 0 && <li>{plural(preview.suspended, "suspended student")}: not moved.</li>}
                </ul>
              )}
              {preview.problems.length > 0 && (
                <Alert tone="error">{preview.problems.map((p) => <div key={p}>{p}</div>)} Choose the stream above and press Update the preview.</Alert>
              )}
              {preview.moves.length > 0 && preview.problems.length === 0 && (
                <>
                  <Alert tone="warn">
                    This changes the class of {plural(preview.moves.length, "student")} at once and there is no one-click undo.
                    Download a backup first in <Link href="/settings/backup" className="underline">Settings → Backup</Link>.
                  </Alert>
                  <ActionForm
                    action={promoteAllStudents}
                    submitLabel={`Promote all ${preview.moves.length} students`}
                    confirmText={`Move ${preview.promote} students up into ${preview.toYear.name}${preview.complete ? ` and mark ${preview.complete} as completed` : ""}? This cannot be undone with one click.`}
                  >
                    <input type="hidden" name="toYearId" value={preview.toYear.id} />
                    <input type="hidden" name="planKey" value={preview.planKey} />
                    <input type="hidden" name="continueToNextLevel" value={continueToNextLevel ? "1" : ""} />
                    <input type="hidden" name="streamMap" value={JSON.stringify(streamMap)} />
                  </ActionForm>
                </>
              )}
              {preview.moves.length === 0 && preview.alreadyInNewYear > 0 && (
                <Alert tone="success">
                  Everyone is promoted into {preview.toYear.name}. Next: teacher allocations and fees for {preview.toYear.name}, then make it the current year in Settings → Years &amp; terms.
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
