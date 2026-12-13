import Link from "next/link";
import { prisma } from "@/lib/db";
import { requirePage, can } from "@/server/auth";
import { addTopic, deleteTopic, updateTopic } from "@/server/actions/curriculum";
import { ConfirmAction, FormDialog, SelectField, TextAreaField, TextField } from "@/components/forms";
import { ScorePicker } from "@/components/score-picker";
import { Alert, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { sp, type SP } from "@/components/data-table";
import { termLabel } from "@/lib/curriculum";
import { FileSpreadsheet } from "lucide-react";

export const metadata = { title: "Curriculum topics" };

const TERM_OPTS = [{ value: "1", label: "Term 1" }, { value: "2", label: "Term 2" }, { value: "3", label: "Term 3" }];

/**
 * Curriculum topics (NCDC lower-secondary syllabus): for each O-Level class and subject, the topics taught in each term.
 * Teachers pick them when adding Activity of Integration chapters; Topic coverage shows which have been assessed.
 */
export default async function CurriculumTopicsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePage("academics.view");
  const q = await searchParams;
  const manage = can(user, "academics.manage");
  const [classes, subjects, counts] = await Promise.all([
    prisma.schoolClass.findMany({ where: { level: "O_LEVEL", isActive: true }, orderBy: { order: "asc" }, select: { id: true, code: true, name: true } }),
    prisma.subject.findMany({ where: { level: "O_LEVEL", isActive: true }, orderBy: [{ reportOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, code: true } }),
    prisma.curriculumTopic.groupBy({ by: ["classId", "subjectId"], _count: true }),
  ]);
  const cls = classes.find((c) => c.id === sp(q, "classId")) ?? classes[0];
  const sub = subjects.find((s) => s.id === sp(q, "subjectId")) ?? subjects[0];
  const countOf = new Map(counts.map((c) => [`${c.classId}:${c.subjectId}`, c._count]));
  const total = counts.reduce((a, c) => a + c._count, 0);
  if (!cls || !sub) return <Alert tone="warn">Set up the O-Level classes and subjects first.</Alert>;

  const topics = await prisma.curriculumTopic.findMany({
    where: { classId: cls.id, subjectId: sub.id }, orderBy: [{ term: "asc" }, { order: "asc" }, { name: "asc" }],
    include: { _count: { select: { activities: true } } },
  });
  const groups = [1, 2, 3, null].map((t) => ({ term: t, rows: topics.filter((x) => x.term === t) })).filter((g) => g.rows.length || g.term !== null);
  const href = (classId: string, subjectId: string) => `/academics/topics?classId=${classId}&subjectId=${subjectId}`;

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">
        The topics of the national curriculum (NCDC syllabus) for each O-Level class and subject, with the term they are taught in.
        Teachers pick these when they add an Activity of Integration chapter, and <Link className="text-brand-700 underline" href="/academics/coverage">Topic coverage</Link> shows which have been assessed.
      </p>
      <ScorePicker fields={[
        { name: "classId", label: "Class", placeholder: "Select class", value: cls.id, options: classes.map((c) => ({ value: c.id, label: c.name })) },
        { name: "subjectId", label: "Subject", placeholder: "Select subject", value: sub.id, options: subjects.map((s) => ({ value: s.id, label: `${s.name}${countOf.get(`${cls.id}:${s.id}`) ? ` (${countOf.get(`${cls.id}:${s.id}`)})` : ""}` })) },
      ]} />

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>{cls.code} {sub.name} — {topics.length} topic{topics.length === 1 ? "" : "s"}</CardTitle>
          {manage && (
            <div className="flex flex-wrap gap-2">
              <FormDialog trigger="+ Add topic" title={`New topic — ${cls.code} ${sub.name}`} action={addTopic} triggerSize="sm" wide>
                <input type="hidden" name="classId" value={cls.id} />
                <input type="hidden" name="subjectId" value={sub.id} />
                <TextField label="Topic" name="name" required placeholder="As written in the syllabus" />
                <SelectField label="Term taught" name="term" options={TERM_OPTS} placeholder="Any term" />
                <TextAreaField label="Learning outcomes (optional)" name="outcomes" rows={4} placeholder="One per line" />
              </FormDialog>
              <Button asChild variant="outline" size="sm"><Link href="/imports?kind=curriculum_topics"><FileSpreadsheet />Upload from Excel</Link></Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {topics.length === 0 && (
            <Alert>No topics yet for {cls.code} {sub.name}. {manage ? "Add them from the syllabus with + Add topic, or upload the whole list for every class and subject from Excel." : "The Director of Studies adds them."}</Alert>
          )}
          {topics.length > 0 && groups.map((g) => (
            <div key={String(g.term)}>
              <h3 className="mb-1 text-sm font-semibold text-slate-700">{termLabel(g.term)}</h3>
              {g.rows.length === 0 ? <p className="text-xs text-slate-500">No topics for this term.</p> : (
                <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                  {g.rows.map((t, i) => (
                    <li key={t.id} className="flex flex-wrap items-start gap-2 px-3 py-2 text-sm" data-topic={t.name}>
                      <span className="w-6 shrink-0 text-slate-400">{i + 1}.</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-800">{t.name}</p>
                        {t.outcomes && <p className="mt-0.5 whitespace-pre-line text-xs text-slate-500">{t.outcomes}</p>}
                        {t._count.activities > 0 && <p className="mt-0.5 text-xs text-emerald-700">Assessed as a chapter {t._count.activities}×</p>}
                      </div>
                      {manage && (
                        <div className="flex shrink-0 gap-1">
                          <FormDialog trigger="Edit" title="Edit topic" action={updateTopic} triggerVariant="ghost" triggerSize="sm" wide>
                            <input type="hidden" name="id" value={t.id} />
                            <TextField label="Topic" name="name" required defaultValue={t.name} />
                            <SelectField label="Term taught" name="term" options={TERM_OPTS} placeholder="Any term" defaultValue={t.term ? String(t.term) : ""} />
                            <TextField label="Position in the term" name="order" type="number" min={1} max={99} defaultValue={t.order} />
                            <TextAreaField label="Learning outcomes (optional)" name="outcomes" rows={4} defaultValue={t.outcomes ?? ""} />
                          </FormDialog>
                          <ConfirmAction action={deleteTopic} fields={{ id: t.id }} label="Delete" variant="ghost"
                            confirm={`Delete the topic "${t.name}"?${t._count.activities ? " Chapters already scored keep their name and scores." : ""}`} />
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Topics loaded ({total})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1 pr-3">Subject</th>{classes.map((c) => <th key={c.id} className="px-2 py-1 text-center">{c.code}</th>)}</tr></thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.id} className="border-t border-slate-100">
                  <td className="py-1 pr-3">{s.name}</td>
                  {classes.map((c) => {
                    const n = countOf.get(`${c.id}:${s.id}`) ?? 0;
                    const here = c.id === cls.id && s.id === sub.id;
                    return (
                      <td key={c.id} className="px-2 py-1 text-center">
                        <Link href={href(c.id, s.id)} className={`inline-block min-w-8 rounded px-2 ${here ? "bg-brand-600 text-white" : n ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100" : "text-slate-400 hover:bg-slate-100"}`}>{n || "—"}</Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
