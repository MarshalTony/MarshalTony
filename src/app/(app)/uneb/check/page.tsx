import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { requirePage } from "@/server/auth";
import { registrationCheck } from "@/server/uneb";
import { registerCandidates } from "@/server/actions/ops";
import { syncCandidateSubjects } from "@/server/actions/uneb";
import { ConfirmAction } from "@/components/forms";
import { Alert, Card, CardContent, PageHeader } from "@/components/ui/card";
import { Table, THead, TH, TR, TD, sp, type SP } from "@/components/data-table";
import { priorExamOf } from "@/lib/uneb";
import { studentName } from "@/lib/utils";
import { UnebNav, unebParams } from "../nav";

export const metadata = { title: "UNEB registration check" };

/** Before registering on the UNEB portal: what is still missing or wrong for each S4 / S6 candidate, with fixes. */
export default async function UnebCheck({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("uneb.manage");
  const params = await searchParams;
  const { level, year } = unebParams(params);
  const showAll = sp(params, "show") === "all";
  const { cls, rows } = await registrationCheck(level, year);
  const withProblems = rows.filter((r) => r.problems.length);
  const serious = rows.filter((r) => r.problems.some((p) => p.serious));
  const noRecord = rows.filter((r) => !r.record).length;
  const changed = rows.filter((r) => r.problems.some((p) => p.key === "changed")).length;
  const tally = (key: string) => rows.filter((r) => r.problems.some((p) => p.key === key || p.key.startsWith(`${key}:`))).length;
  const shown = showAll ? rows : withProblems;
  const prior = priorExamOf(level);
  const fixLinks = (r: (typeof rows)[number]) => {
    const out: { href: string; label: string }[] = [];
    const keys = new Set(r.problems.map((p) => p.key.split(":")[0]));
    if (keys.has("lin") || keys.has("dob") || keys.has("prior") || keys.has("priorYear")) out.push({ href: `/students/${r.id}/edit`, label: "Edit details" });
    if (keys.has("photo")) out.push({ href: `/students/photos?classId=${r.classId}&show=missing`, label: "Add photo" });
    if (keys.has("missing") || keys.has("notOffered") || keys.has("alevel") || keys.has("count")) out.push({ href: `/students/${r.id}#subjects`, label: "Change subjects" });
    if (keys.has("dupIndex") || keys.has("inactive")) out.push({ href: `/uneb?level=${level}&year=${year}`, label: "Edit candidate" });
    return out;
  };

  return (
    <>
      <PageHeader title="UNEB registration check" description={`${level} ${year} — everything the UNEB portal will ask for, checked before you register.`} />
      <UnebNav current="/check" level={level} year={year} />
      {!cls && <Alert tone="warn" className="mb-4">There is no class {level === "UCE" ? "S4" : "S6"} in the system.</Alert>}

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Candidates", rows.length, ""],
          ["Ready", rows.length - serious.length, rows.length && !serious.length ? "text-emerald-700" : ""],
          ["Need attention", serious.length, serious.length ? "text-red-700" : ""],
          ["Warnings only", withProblems.length - serious.length, withProblems.length - serious.length ? "text-amber-700" : ""],
        ].map(([k, v, c]) => <Card key={k as string}><CardContent className="py-3"><p className="text-xs text-slate-500">{k}</p><p className={`text-2xl font-semibold ${c}`}>{v}</p></CardContent></Card>)}
      </div>

      {(noRecord > 0 || changed > 0) && (
        <Card className="mb-4">
          <CardContent className="flex flex-wrap items-center gap-3 py-3 text-sm">
            {noRecord > 0 && (
              <span className="flex flex-wrap items-center gap-2"><b>{noRecord}</b> student(s) have no {level} {year} candidate record.
                <ConfirmAction action={registerCandidates} fields={{ examLevel: level, year: String(year) }} label="Create the missing records" variant="default" confirm={`Create ${level} ${year} candidate records for every active ${level === "UCE" ? "S4" : "S6"} student who has none (with their current subjects)?`} />
              </span>
            )}
            {changed > 0 && (
              <span className="flex flex-wrap items-center gap-2"><b>{changed}</b> candidate record(s) have old subjects.
                <ConfirmAction action={syncCandidateSubjects} fields={{ examLevel: level, year: String(year) }} label="Update their subjects" confirm="Make every candidate record's subjects the same as the student's current subjects?" />
              </span>
            )}
          </CardContent>
        </Card>
      )}

      {rows.length > 0 && (
        <p className="mb-3 text-sm text-slate-600">
          Missing: LIN <b>{tally("lin")}</b> · date of birth <b>{tally("dob")}</b> · photo <b>{tally("photo")}</b> · {prior} index <b>{tally("prior")}</b> · subject problems <b>{tally("missing") + tally("notOffered") + tally("alevel")}</b>
          {" · "}<Link href={`/uneb/check?level=${level}&year=${year}${showAll ? "" : "&show=all"}`} className="text-brand-700 underline">{showAll ? "Show only problems" : "Show everyone"}</Link>
        </p>
      )}
      {rows.length > 0 && !withProblems.length && <Alert tone="success" className="mb-4"><CheckCircle2 className="mr-1 inline h-4 w-4" />All {rows.length} candidates have everything UNEB needs. You can register them on the UNEB portal.</Alert>}

      {shown.length > 0 && (
        <Table>
          <THead><tr><TH>#</TH><TH>Candidate</TH><TH>{prior} index</TH><TH>Subjects</TH><TH>What to fix</TH><TH /></tr></THead>
          <tbody>
            {shown.map((r, i) => (
              <TR key={r.id}>
                <TD className="text-slate-400">{i + 1}</TD>
                <TD><Link href={`/students/${r.id}`} className="font-medium hover:underline">{studentName(r)}</Link><span className="block text-xs text-slate-500">{r.admissionNo} · {r.schoolClass.code} {r.stream.name}{r.record?.candidateNo ? ` · UNEB ${r.record.candidateNo}` : ""}</span></TD>
                <TD className="font-mono text-xs">{r.priorExamIndexNo ?? "—"}{r.priorExamYear ? <span className="block text-slate-400">{r.priorExamYear}</span> : null}</TD>
                <TD>{r.subjectCount}</TD>
                <TD className="text-sm">
                  {r.problems.length ? (
                    <ul className="space-y-0.5">{r.problems.map((p) => <li key={p.key} className={p.serious ? "text-red-700" : "text-amber-700"}>{p.serious ? "• " : "△ "}{p.label}</li>)}</ul>
                  ) : <span className="text-emerald-700">✓ Ready</span>}
                </TD>
                <TD className="whitespace-nowrap text-sm">{fixLinks(r).map((f) => <Link key={f.label} href={f.href} className="mr-2 text-brand-700 underline">{f.label}</Link>)}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
      {rows.length === 0 && <Alert>No {level === "UCE" ? "S4" : "S6"} students and no {level} {year} candidate records.</Alert>}
    </>
  );
}
