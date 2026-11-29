import Link from "next/link";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { saveExamSets } from "@/server/actions/exams";
import { ScorePicker } from "@/components/score-picker";
import { ExamSetsGrid } from "@/components/exam-sets-grid";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { sp, type SP } from "@/components/data-table";

export const metadata = { title: "Exam sets" };

/** Examinations → Exam sets: per term and class, which exam sets (B.O.T, M.T, E.O.T…) count on the term report. */
export default async function ExamSetsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("exams.manage");
  const q = await searchParams;
  const years = await prisma.academicYear.findMany({ include: { terms: { orderBy: { number: "asc" } } }, orderBy: { startDate: "desc" } });
  const allTerms = years.flatMap((y) => y.terms);
  const current = allTerms.find((t) => t.isCurrent);
  const term = allTerms.find((t) => t.id === sp(q, "termId")) ?? current ?? allTerms[0];
  const year = years.find((y) => y.id === (sp(q, "yearId") ?? term?.academicYearId)) ?? years[0];
  const termInYear = year?.terms.find((t) => t.id === term?.id) ?? year?.terms.find((t) => t.isCurrent) ?? year?.terms[0];
  const [classes, types, rows, exams] = termInYear ? await Promise.all([
    prisma.schoolClass.findMany({ where: { isActive: true }, orderBy: { order: "asc" } }),
    prisma.examType.findMany({ where: { isActive: true, code: { not: "TERM" } }, orderBy: { order: "asc" } }),
    prisma.examSet.findMany({ where: { termId: termInYear.id, considered: true } }),
    prisma.exam.findMany({ where: { termId: termInYear.id, isComposite: false }, include: { classes: true } }),
  ]) : [[], [], [], []];
  const initial: Record<string, string[]> = {};
  for (const r of rows) (initial[r.classId] ??= []).push(r.examTypeId);
  const created: Record<string, string[]> = {};
  for (const e of exams) for (const c of e.classes) (created[c.classId] ??= []).push(e.examTypeId);

  return (
    <>
      <PageHeader
        title="Exam sets"
        description="Choose which exam sets count on each class's term report. Switch on two or more (e.g. B.O.T and E.O.T) and the report card adds them and takes the average."
        actions={<Button asChild variant="outline"><Link href="/exams">Back to examinations</Link></Button>}
      />
      <ScorePicker fields={[
        { name: "yearId", label: "Year", placeholder: "Choose a year", value: year?.id, options: years.map((y) => ({ value: y.id, label: `${y.name}${y.isCurrent ? " (current)" : ""}` })), resets: ["termId"] },
        { name: "termId", label: "Term", placeholder: "Choose a term", value: termInYear?.id, options: (year?.terms ?? []).map((t) => ({ value: t.id, label: `${t.name}${t.isCurrent ? " (current)" : ""}` })) },
      ]} />
      {termInYear ? (
        <ExamSetsGrid
          key={termInYear.id}
          action={saveExamSets}
          termId={termInYear.id}
          classes={classes.map((c) => ({ id: c.id, name: c.name, level: c.level }))}
          types={types.map((t) => ({ id: t.id, code: t.code, label: t.name }))}
          initial={initial}
          created={created}
        />
      ) : <p className="text-sm text-slate-500">No academic year has been set up yet.</p>}
    </>
  );
}
