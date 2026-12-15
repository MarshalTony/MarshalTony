import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { copyScaleForALevel, saveALevelGrading, saveGradingScale, saveResultRule } from "@/server/actions/settings";
import { aLevelGradingOf, type ALevelGrading } from "@/lib/uace";
import { ActionForm, CheckboxField, FormDialog, Grid, SelectField, TextAreaField, TextField } from "@/components/forms";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TH, TR, TD } from "@/components/data-table";

const levelOpts = [{ value: "O_LEVEL", label: "O-Level" }, { value: "A_LEVEL", label: "A-Level" }];
const appliesOpts = [{ value: "ALL", label: "All subjects" }, { value: "PRINCIPAL", label: "Principal subjects" }, { value: "SUBSIDIARY", label: "Subsidiary subjects" }, { value: "ACTIVITY", label: "Activities of Integration (scores out of 3)" }, { value: "PAPER", label: "A-Level paper grades (D1–F9; points = grade number)" }];

export default async function GradingSettings() {
  await requirePage("exams.manage");
  const [scales, rules, setting] = await Promise.all([
    prisma.gradingScale.findMany({ orderBy: [{ level: "asc" }, { name: "asc" }], include: { bands: { orderBy: { minScore: "desc" } } } }),
    prisma.resultRule.findMany(),
    prisma.schoolSetting.findUnique({ where: { id: 1 }, select: { reportTemplate: true } }),
  ]);
  const method = aLevelGradingOf(setting?.reportTemplate);
  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">
        The <strong>default</strong> scale for each level and subject group is used when results are generated. A-Level principal and subsidiary subjects can use separate scales and points.
      </p>
      <Card data-alevel-grading>
        <CardHeader><CardTitle>How S5–S6 subjects are graded</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={saveALevelGrading} submitLabel="Save">
            <div className="grid gap-3 md:grid-cols-2">
              {([
                ["PAPERS", "UNEB paper method (recommended)", "Each paper gets a grade D1–F9 from the A-Level Paper Grades scale; the subject grade A–F comes from the paper grades (the weakest paper decides), with UNEB points A = 6 … F = 0."],
                ["PERCENT", "Percentage scale", "The subject's percentage (average of its papers) is graded on the A-Level Principal scale (principal subjects) and the A-Level Subsidiary scale (General Paper, Sub-Maths, Sub-ICT). Edit those scales below to set the grades, ranges and points."],
              ] as [ALevelGrading, string, string][]).map(([value, label, text]) => (
                <label key={value} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${method === value ? "border-brand-500 bg-brand-50" : "border-slate-200"}`}>
                  <input type="radio" name="aLevelGrading" value={value} defaultChecked={method === value} className="mt-1 h-4 w-4 accent-brand-700" />
                  <span><span className="block text-sm font-semibold">{label}{method === value && <Badge color="green" className="ml-2">In use</Badge>}</span><span className="block text-xs text-slate-600">{text}</span></span>
                </label>
              ))}
            </div>
            {!scales.some((x) => x.isDefault && x.level === "A_LEVEL" && (x.appliesTo === "PRINCIPAL" || x.appliesTo === "ALL")) && (
              <p className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800" data-no-principal>No S5–S6 principal-subject scale is ticked as Default, so Percentage scale cannot be used yet. Edit “A-Level Principal” and tick Default, or press “Copy for S5–S6” on the O-Level A–E scale.</p>
            )}
            <p className="text-xs text-slate-500">The S5–S6 report card, results, score sheet, analysis and progressive report follow this choice. Results are made again automatically the next time they are opened or printed.</p>
          </ActionForm>
        </CardContent>
      </Card>
      <FormDialog trigger="New grading scale" title="New grading scale" action={saveGradingScale} wide>
        <ScaleFields />
      </FormDialog>
      <div className="grid gap-5 lg:grid-cols-2">
        {scales.map((s) => (
          <Card key={s.id}>
            <CardHeader>
              <CardTitle>{s.name} {s.isDefault && <Badge color="green">Default</Badge>}</CardTitle>
              <div className="flex gap-2">
              {s.level === "O_LEVEL" && s.appliesTo === "ALL" && (
                <FormDialog trigger="Copy for S5–S6" title={`Use “${s.name}” for S5–S6 too`} action={copyScaleForALevel} triggerVariant="outline" triggerSize="sm" submitLabel="Make the copy">
                  <input type="hidden" name="id" value={s.id} />
                  <p className="text-sm text-slate-600">A copy of these grades becomes the <b>S5–S6 principal-subject scale</b> (General Paper, Sub-Maths and Sub-ICT keep the subsidiary scale). S1–S4 keep this scale. The copy is used when <b>How S5–S6 subjects are graded</b> is set to <b>Percentage scale</b>.</p>
                </FormDialog>
              )}
              <FormDialog trigger="Edit" title={`Edit ${s.name}`} action={saveGradingScale} wide triggerVariant="outline" triggerSize="sm">
                <input type="hidden" name="id" value={s.id} />
                <ScaleFields s={s} />
              </FormDialog>
              </div>
            </CardHeader>
            <CardContent>
              <p className="mb-2 text-xs text-slate-500">{s.level === "O_LEVEL" ? "O-Level" : "A-Level"} · {appliesOpts.find((a) => a.value === s.appliesTo)?.label}</p>
              {(() => { const u = scaleUse(s, method, scales); return <p className={`mb-2 rounded px-2 py-1 text-xs font-medium ${u.used ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`} data-scale-use>{u.used ? "Used: " : "Not used: "}{u.text}</p>; })()}
              <Table>
                <THead><tr><TH>{s.appliesTo === "ACTIVITY" ? "Identifier" : "Grade"}</TH><TH>{s.appliesTo === "ACTIVITY" ? "Score range" : "Range (%)"}</TH><TH>Points</TH><TH>Remark</TH></tr></THead>
                <tbody>
                  {s.bands.map((b) => <TR key={b.id}><TD className="font-semibold">{b.grade}</TD><TD>{Number(b.minScore)} – {Number(b.maxScore)}</TD><TD>{Number(b.points)}</TD><TD>{b.remark}{b.description && <p className="text-xs text-slate-500">{b.description}</p>}</TD></TR>)}
                </tbody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {(["O_LEVEL", "A_LEVEL"] as const).map((level) => {
          const r = rules.find((x) => x.level === level);
          const div = Array.isArray(r?.divisions) ? (r!.divisions as { label: string; min: number; max: number }[]) : [];
          return (
            <Card key={level}>
              <CardHeader><CardTitle>{level === "O_LEVEL" ? "O-Level" : "A-Level"} ranking rules</CardTitle></CardHeader>
              <CardContent>
                <ActionForm action={saveResultRule}>
                  <input type="hidden" name="level" value={level} />
                  <Grid>
                    <SelectField label="Rank students by" name="rankingBasis" defaultValue={r?.rankingBasis ?? "AVERAGE"} options={[
                      { value: "AVERAGE", label: "Average percentage (higher is better)" }, { value: "TOTAL", label: "Total marks (higher is better)" },
                      { value: "POINTS", label: "Total points (higher is better)" }, { value: "AGGREGATE", label: "Best-N aggregate (lower is better)" },
                    ]} />
                    <TextField label="Best N subjects (aggregate)" name="bestOfSubjects" type="number" defaultValue={r?.bestOfSubjects?.toString() ?? ""} />
                    <SelectField label="Tied positions" name="tieMethod" defaultValue={r?.tieMethod ?? "COMPETITION"} options={[{ value: "COMPETITION", label: "Share position, skip next (1, 1, 3)" }, { value: "DENSE", label: "Share position, no gap (1, 1, 2)" }]} />
                    <SelectField label="Absent from a paper" name="absentPolicy" defaultValue={r?.absentPolicy ?? "EXCLUDE"} options={[{ value: "EXCLUDE", label: "Leave subject out of average" }, { value: "ZERO", label: "Count as zero" }]} />
                    <TextField label="Minimum subjects to be ranked" name="minSubjectsToRank" type="number" defaultValue={String(r?.minSubjectsToRank ?? 1)} required />
                    <TextField label="Best students per class" name="topClassCount" type="number" defaultValue={String(r?.topClassCount ?? 12)} required />
                    <TextField label="Best students per stream" name="topStreamCount" type="number" defaultValue={String(r?.topStreamCount ?? 3)} required />
                  </Grid>
                  <TextAreaField label="Divisions (one per line: LABEL, MIN, MAX — leave empty for none)" name="divisions" rows={4} defaultValue={div.map((d) => `${d.label}, ${d.min}, ${d.max}`).join("\n")} placeholder={"I, 8, 32\nII, 33, 45"} />
                </ActionForm>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function ScaleFields({ s }: { s?: { name: string; level: string; appliesTo: string; isDefault: boolean; bands: { grade: string; minScore: unknown; maxScore: unknown; points: unknown; remark: string; description: string | null }[] } }) {
  return (
    <>
      <TextField label="Name" name="name" defaultValue={s?.name ?? ""} required />
      <Grid>
        <SelectField label="Level" name="level" options={levelOpts} defaultValue={s?.level} required />
        <SelectField label="Applies to" name="appliesTo" options={appliesOpts} defaultValue={s?.appliesTo ?? "ALL"} required />
      </Grid>
      <CheckboxField name="isDefault" label="Use as the default scale" defaultChecked={s?.isDefault} />
      <TextAreaField
        label="Bands — one per line: GRADE, MIN, MAX, POINTS, REMARK | optional long description"
        name="bands"
        rows={9}
        required
        className="font-mono"
        defaultValue={s?.bands.map((b) => `${b.grade}, ${Number(b.minScore)}, ${Number(b.maxScore)}, ${Number(b.points)}, ${b.remark}${b.description ? ` | ${b.description}` : ""}`).join("\n")}
        placeholder={"A, 80, 100, 6, Excellent\nB, 70, 79.99, 5, Very good"}
      />
    </>
  );
}

/** Which report each scale feeds, so nobody edits a scale that is not in use without knowing. */
function scaleUse(s: { level: string; appliesTo: string; isDefault: boolean }, method: ALevelGrading, all: { level: string; appliesTo: string; isDefault: boolean }[]): { used: boolean; text: string } {
  if (!s.isDefault) {
    const other = all.some((x) => x.isDefault && x.level === s.level && x.appliesTo === s.appliesTo);
    return { used: false, text: other ? "another scale of this kind is the default. Tick Default when editing to use this one." : "tick Default when editing to use it." };
  }
  if (s.level === "O_LEVEL") return s.appliesTo === "ACTIVITY"
    ? { used: true, text: "S1–S4 activities of integration (identifier 3 / 2 / 1)." }
    : { used: true, text: "S1–S4 report cards, results and analysis." };
  if (s.appliesTo === "PAPER") return method === "PAPERS"
    ? { used: true, text: "S5–S6 paper grades D1–F9, which decide the subject grade (UNEB paper method)." }
    : { used: false, text: "S5–S6 is graded by percentage (choice above)." };
  if (s.appliesTo === "PRINCIPAL" || s.appliesTo === "SUBSIDIARY" || s.appliesTo === "ALL") {
    if (method !== "PERCENT") return { used: false, text: "S5–S6 grades come from the paper grades (UNEB paper method, choice above)." };
    if (s.appliesTo !== "ALL") return { used: true, text: `S5–S6 ${s.appliesTo === "SUBSIDIARY" ? "subsidiary (General Paper, Sub-Maths, Sub-ICT)" : "principal"} subject grades and points (percentage scale).` };
    // An "All subjects" A-Level scale fills in for whichever group has no default scale of its own.
    const has = (k: string) => all.some((x) => x.isDefault && x.level === "A_LEVEL" && x.appliesTo === k);
    const groups = [!has("PRINCIPAL") && "principal", !has("SUBSIDIARY") && "subsidiary"].filter(Boolean);
    return groups.length
      ? { used: true, text: `S5–S6 ${groups.join(" and ")} subject grades and points (percentage scale).` }
      : { used: false, text: "the S5–S6 Principal and Subsidiary scales are used instead." };
  }
  return { used: false, text: "not used for report cards." };
}
