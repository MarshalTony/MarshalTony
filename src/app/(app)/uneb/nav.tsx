import Link from "next/link";
import { sp, type SP } from "@/components/data-table";

/** Exam (UCE/UACE) and year from the address, defaulting to UCE and this year. */
export function unebParams(params: SP) {
  const level = (sp(params, "level") === "UACE" ? "UACE" : "UCE") as "UCE" | "UACE";
  const year = Number(sp(params, "year")) || new Date().getFullYear();
  return { level, year, q: `level=${level}&year=${year}` };
}

const TABS = [["", "Candidates"], ["/check", "Registration check"], ["/results", "Results"], ["/analysis", "Analysis"]] as const;

/** Tabs + exam/year picker shared by the UNEB pages (the choice is kept when switching tabs). */
export function UnebNav({ current, level, year }: { current: (typeof TABS)[number][0]; level: string; year: number }) {
  const this_ = new Date().getFullYear();
  return (
    <div className="no-print mb-4 space-y-3">
      <div className="flex flex-wrap gap-x-1 border-b border-slate-200">
        {TABS.map(([path, label]) => (
          <Link key={path} href={`/uneb${path}?level=${level}&year=${year}`} className={`-mb-px border-b-2 px-3 py-2 text-sm ${current === path ? "border-brand-700 font-medium text-brand-800" : "border-transparent text-slate-600 hover:text-slate-900"}`}>{label}</Link>
        ))}
      </div>
      <form className="flex flex-wrap items-center gap-2" action={`/uneb${current}`}>
        <select name="level" defaultValue={level} aria-label="Examination" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
          <option value="UCE">UCE (S4)</option><option value="UACE">UACE (S6)</option>
        </select>
        <select name="year" defaultValue={String(year)} aria-label="Year" className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
          {Array.from({ length: 8 }, (_, i) => this_ + 1 - i).map((y) => <option key={y}>{y}</option>)}
        </select>
        <button className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm hover:bg-slate-50">Show</button>
      </form>
    </div>
  );
}
