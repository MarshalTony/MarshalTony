import Link from "next/link";
import { Download } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { uploadImport } from "@/server/actions/imports";
import { ActionForm, TextField } from "@/components/forms";
import { Alert, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UnebResultsGrid } from "@/components/uneb-results-grid";
import { studentName } from "@/lib/utils";
import type { SP } from "@/components/data-table";
import { UnebNav, unebParams } from "../nav";

export const metadata = { title: "UNEB results" };

/** UNEB results after release: type each candidate's grades, or fill the Excel template. */
export default async function UnebResults({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("uneb.manage");
  const { level, year, q } = unebParams(await searchParams);
  const list = await prisma.unebCandidate.findMany({
    where: { examLevel: level, year, status: { not: "WITHDRAWN" } },
    include: { student: { select: { admissionNo: true, firstName: true, lastName: true, otherNames: true } }, subjects: { include: { subject: { select: { code: true, name: true, shortName: true, category: true, reportOrder: true } } } } },
    orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
  });
  const subjects = [...new Map(list.flatMap((c) => c.subjects.map((e) => [e.subject.code, e.subject] as const))).values()]
    .sort((a, b) => a.reportOrder - b.reportOrder || a.name.localeCompare(b.name));
  const done = list.filter((c) => c.subjects.length && c.subjects.every((e) => e.grade)).length;
  return (
    <>
      <PageHeader title="UNEB results" description={`${level} ${year} — enter the grades from the UNEB results, then see the Analysis.`} />
      <UnebNav current="/results" level={level} year={year} />
      {list.length === 0 ? (
        <Alert>No {level} {year} candidate records. Create them on the <Link className="underline" href={`/uneb?${q}`}>Candidates</Link> tab first.</Alert>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600"><b>{done}</b> of {list.length} candidates have all their grades.{done > 0 && <> See the <Link className="text-brand-700 underline" href={`/uneb/analysis?${q}`}>Analysis</Link>.</>}</p>
          <UnebResultsGrid level={level} year={year}
            subjects={subjects.map((s) => ({ code: s.code, label: s.shortName ?? s.code, name: s.name, category: s.category }))}
            candidates={list.map((c) => ({
              id: c.id, name: studentName(c.student), adm: c.student.admissionNo, index: c.candidateNo, result: c.result,
              entries: Object.fromEntries(c.subjects.map((e) => [e.subject.code, { id: e.id, grade: e.grade }])),
            }))} />
          <Card>
            <CardHeader><CardTitle>Or fill it in Excel</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Button asChild variant="outline" size="sm"><a href={`/api/templates/uneb_results?${q}`}><Download />Download the template (all candidates and subjects)</a></Button>
              <ActionForm action={uploadImport} submitLabel="Upload and check" refresh={false}>
                <input type="hidden" name="kind" value="uneb_results" />
                <input type="hidden" name="level" value={level} />
                <input type="hidden" name="year" value={year} />
                <TextField label="Completed template (.xlsx)" name="file" type="file" accept=".xlsx" required hint="Every row is checked first; nothing is saved until you confirm." />
              </ActionForm>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
