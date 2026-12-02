"use client";
import * as React from "react";
import { ActionForm, SubmitButton } from "./forms";
import { saveUnebResults } from "@/server/actions/uneb";
import { normalizeGrade, uaceTotal, type ExamLevel } from "@/lib/uneb";

type Subject = { code: string; label: string; name: string; category: string };
type Cand = { id: string; name: string; adm: string; index: string | null; result: string | null; entries: Record<string, { id: string; grade: string | null }> };

/** UNEB results: one row per candidate, one box per registered subject; grades checked as you type; UACE points live. */
export function UnebResultsGrid({ level, year, subjects, candidates }: { level: ExamLevel; year: number; subjects: Subject[]; candidates: Cand[] }) {
  const [grades, setGrades] = React.useState<Record<string, Record<string, string>>>(() =>
    Object.fromEntries(candidates.map((c) => [c.id, Object.fromEntries(Object.entries(c.entries).map(([code, e]) => [code, e.grade ?? ""]))])));
  const [results, setResults] = React.useState<Record<string, string>>(() => Object.fromEntries(candidates.map((c) => [c.id, c.result ?? ""])));
  const [dirty, setDirty] = React.useState(false);
  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const payload = JSON.stringify(candidates.map((c) => ({
    candidateId: c.id,
    grades: Object.fromEntries(Object.entries(c.entries).map(([code, e]) => [e.id, grades[c.id]?.[code] ?? ""])),
    result: results[c.id] ?? "",
  })));
  const bad = (cat: string, v: string) => !!v.trim() && "error" in normalizeGrade(level, cat, v);
  const anyBad = candidates.some((c) => subjects.some((s) => c.entries[s.code] && bad(s.category, grades[c.id]?.[s.code] ?? "")));

  return (
    <ActionForm action={saveUnebResults} hideSubmit onSuccess={() => setDirty(false)}>
      <input type="hidden" name="examLevel" value={level} /><input type="hidden" name="year" value={year} /><input type="hidden" name="payload" value={payload} />
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr>
              <th className="sticky left-0 z-10 bg-slate-50 p-2 text-left">Candidate</th>
              {subjects.map((s) => <th key={s.code} className="p-2 text-center" title={s.name}>{s.label}</th>)}
              <th className="p-2 text-left">{level === "UCE" ? "Result" : "Points"}</th>
            </tr>
          </thead>
          <tbody>
            {candidates.map((c) => {
              const pts = level === "UACE" ? uaceTotal(subjects.filter((s) => c.entries[s.code]).map((s) => ({ category: s.category, grade: grades[c.id]?.[s.code]?.trim() || null }))) : null;
              return (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="sticky left-0 z-10 min-w-48 bg-white p-2"><span className="font-medium">{c.name}</span><span className="block font-mono text-xs text-slate-500">{c.index ?? c.adm}</span></td>
                  {subjects.map((s) => {
                    const has = !!c.entries[s.code];
                    const v = grades[c.id]?.[s.code] ?? "";
                    return (
                      <td key={s.code} className="p-1 text-center">
                        {has ? (
                          <input value={v} maxLength={3} aria-label={`${c.name} — ${s.name}`} autoCapitalize="characters"
                            onChange={(e) => { setGrades((g) => ({ ...g, [c.id]: { ...g[c.id], [s.code]: e.target.value.toUpperCase() } })); setDirty(true); }}
                            className={`h-9 w-12 rounded border text-center font-mono text-base uppercase sm:text-sm ${bad(s.category, v) ? "border-red-500 bg-red-50 text-red-800" : "border-slate-300"}`} />
                        ) : <span className="text-slate-300">·</span>}
                      </td>
                    );
                  })}
                  <td className="p-1">
                    {level === "UCE"
                      ? <input value={results[c.id] ?? ""} maxLength={60} aria-label={`${c.name} — result`} placeholder="e.g. Division 1" onChange={(e) => { setResults((r) => ({ ...r, [c.id]: e.target.value })); setDirty(true); }} className="h-9 w-36 rounded border border-slate-300 px-2 text-sm" />
                      : <span className="font-semibold">{pts ?? "—"}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur">
        <span className="text-sm text-slate-600">
          {level === "UCE" ? "Grades: A–E (or D1–F9), X = absent." : "Principal: A B C D E O F · Subsidiary: O/F or 1–9 · X = absent. Points count automatically."}
          {anyBad && <span className="ml-2 font-medium text-red-700">Fix the red boxes before saving.</span>}
          {dirty && !anyBad && <span className="ml-2 text-amber-700">not saved yet</span>}
        </span>
        <span className="ml-auto"><SubmitButton disabled={anyBad}>Save results</SubmitButton></span>
      </div>
    </ActionForm>
  );
}
