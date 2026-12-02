import Link from "next/link";
import { Download } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { getSchool } from "@/server/school";
import { Alert, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/print-button";
import { Table, THead, TH, TR, TD, type SP } from "@/components/data-table";
import { sortGrades, unebAnalysis, type AnalysisCandidate, type ExamLevel } from "@/lib/uneb";
import { studentName } from "@/lib/utils";
import { UnebNav, unebParams } from "../nav";

export const metadata = { title: "UNEB results analysis" };

async function load(level: ExamLevel, year: number): Promise<AnalysisCandidate[]> {
  const list = await prisma.unebCandidate.findMany({
    where: { examLevel: level, year, status: { not: "WITHDRAWN" } },
    include: { student: { select: { firstName: true, lastName: true, otherNames: true } }, subjects: { include: { subject: { select: { name: true, category: true } } } } },
  });
  return list.map((c) => ({ id: c.id, name: studentName(c.student), result: c.result, totalPoints: c.totalPoints, entries: c.subjects.map((e) => ({ subject: e.subject.name, category: e.subject.category, grade: e.grade })) }));
}

export default async function UnebAnalysis({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("uneb.manage");
  const { level, year, q } = unebParams(await searchParams);
  const [school, cands, years] = await Promise.all([
    getSchool(), load(level, year),
    prisma.unebCandidate.findMany({ where: { examLevel: level, subjects: { some: { grade: { not: null } } } }, distinct: ["year"], select: { year: true }, orderBy: { year: "desc" }, take: 6 }),
  ]);
  const a = unebAnalysis(level, cands);
  const history = await Promise.all(years.map(async (y) => ({ year: y.year, a: y.year === year ? a : unebAnalysis(level, await load(level, y.year)) })));
  const grades = sortGrades([...new Set(a.bySubject.flatMap((s) => Object.keys(s.counts)))]);
  const goodLabel = level === "UCE" ? "% credit (A–C / D1–C6)" : "% pass";

  return (
    <>
      <PageHeader title={`${school.name} — ${level} ${year} results`} description={`UNEB ${level === "UCE" ? "Uganda Certificate of Education (S4)" : "Uganda Advanced Certificate of Education (S6)"} — analysis of the school's results.`} actions={
        <div className="no-print flex gap-2">
          <PrintButton />
          {["xlsx", "pdf"].map((f) => <Button key={f} asChild variant="outline"><a href={`/api/reports/uneb-results?${q}&format=${f}`} target="_blank"><Download />Results list {f.toUpperCase()}</a></Button>)}
        </div>
      } />
      <UnebNav current="/analysis" level={level} year={year} />
      {a.withResults === 0 ? (
        <Alert>No {level} {year} results entered yet. Enter them on the <Link className="underline" href={`/uneb/results?${q}`}>Results</Link> tab.</Alert>
      ) : (
        <div className="space-y-5">
          {a.withResults < a.candidates && <Alert tone="warn">Results entered for {a.withResults} of {a.candidates} candidates — the figures below cover those only.</Alert>}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Candidates with results", String(a.withResults)],
              [goodLabel + " (all subjects)", a.goodPct != null ? `${a.goodPct}%` : "—"],
              ...(level === "UACE"
                ? [["Average points", String(a.avgPoints ?? "—")], ["2+ principal passes", `${a.twoPrincipals} (${Math.round(((a.twoPrincipals ?? 0) / a.withResults) * 100)}%)`]]
                : Object.entries(a.resultCounts).sort(([x], [y]) => x.localeCompare(y)).slice(0, 2).map(([k, v]) => [k, `${v} (${Math.round((v / a.withResults) * 100)}%)`])),
            ].map(([k, v]) => <Card key={k}><CardContent className="py-3"><p className="text-xs text-slate-500">{k}</p><p className="text-2xl font-semibold">{v}</p></CardContent></Card>)}
          </div>
          {level === "UCE" && Object.keys(a.resultCounts).length > 0 && (
            <Card><CardHeader><CardTitle>Overall results</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2 text-sm">
              {Object.entries(a.resultCounts).sort(([x], [y]) => x.localeCompare(y)).map(([k, v]) => <span key={k} className="rounded-full border border-slate-200 px-3 py-1">{k}: <b>{v}</b> ({Math.round((v / a.withResults) * 100)}%)</span>)}
            </CardContent></Card>
          )}
          <Card>
            <CardHeader><CardTitle>Subjects</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <THead><tr><TH>Subject</TH><TH>Candidates</TH>{grades.map((g) => <TH key={g} className="text-center">{g}</TH>)}<TH>{goodLabel}</TH>{level === "UACE" && <TH>Mean points</TH>}</tr></THead>
                <tbody>
                  {a.bySubject.map((s) => (
                    <TR key={s.subject}>
                      <TD className="font-medium">{s.subject}</TD><TD>{s.total}</TD>
                      {grades.map((g) => <TD key={g} className="text-center">{s.counts[g] ?? ""}</TD>)}
                      <TD><span className={s.goodPct >= 70 ? "font-semibold text-emerald-700" : s.goodPct < 40 ? "font-semibold text-red-700" : ""}>{s.goodPct}%</span></TD>
                      {level === "UACE" && <TD>{s.meanPoints ?? "—"}</TD>}
                    </TR>
                  ))}
                </tbody>
              </Table>
            </CardContent>
          </Card>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Best candidates</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <THead><tr><TH>#</TH><TH>Candidate</TH><TH>{level === "UACE" ? "Points" : "Result"}</TH><TH>Grades</TH></tr></THead>
                  <tbody>{a.ranked.slice(0, 10).map((c, i) => (
                    <TR key={c.id}><TD>{i + 1}</TD><TD className="font-medium">{c.name}</TD><TD>{level === "UACE" ? c.totalPoints ?? "—" : c.result ?? "—"}</TD>
                      <TD className="font-mono text-xs">{c.entries.filter((e) => e.grade).map((e) => e.grade).join(" ")}</TD></TR>
                  ))}</tbody>
                </Table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Year by year</CardTitle></CardHeader>
              <CardContent>
                {history.length < 2 && <p className="mb-2 text-sm text-slate-500">Enter earlier years&apos; results (choose the year above) to compare.</p>}
                <Table>
                  <THead><tr><TH>Year</TH><TH>Candidates</TH><TH>{goodLabel}</TH>{level === "UACE" ? <><TH>Avg points</TH><TH>2+ principals</TH></> : <TH>Top result</TH>}</tr></THead>
                  <tbody>{history.map(({ year: y, a: h }) => {
                    const top = Object.entries(h.resultCounts).sort(([x], [z]) => x.localeCompare(z))[0];
                    return (
                      <TR key={y}><TD className={y === year ? "font-semibold" : ""}><Link href={`/uneb/analysis?level=${level}&year=${y}`} className="hover:underline">{y}</Link></TD><TD>{h.withResults}</TD><TD>{h.goodPct ?? "—"}%</TD>
                        {level === "UACE" ? <><TD>{h.avgPoints ?? "—"}</TD><TD>{h.twoPrincipals}</TD></> : <TD>{top ? `${top[0]}: ${top[1]}` : "—"}</TD>}</TR>
                    );
                  })}</tbody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
