"use client";
import * as React from "react";
import { ActionForm, SubmitButton } from "./forms";
import type { ActionResult } from "@/server/action";

const OPTS = [
  { v: "PRESENT", l: "P", name: "present", c: "peer-checked:bg-emerald-600" },
  { v: "ABSENT", l: "A", name: "absent", c: "peer-checked:bg-red-600" },
  { v: "LATE", l: "L", name: "late", c: "peer-checked:bg-amber-500" },
  { v: "EXCUSED", l: "E", name: "excused", c: "peer-checked:bg-brand-600" },
];

/** Daily register: one row per learner (or staff), P / A / L / E; big buttons on phones, sticky save bar with counts. */
export function AttendanceGrid({
  action, rows, hidden, withTime,
}: {
  action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  rows: { id: string; label: string; sub?: string; status: string | null; remark: string | null; timeIn?: string | null }[];
  hidden: Record<string, string>; withTime?: boolean;
}) {
  const initial = React.useMemo(() => Object.fromEntries(rows.map((r) => [r.id, r.status ?? "PRESENT"])), [rows]);
  const [vals, setVals] = React.useState(initial);
  const [dirty, setDirty] = React.useState(false);
  const unsaved = dirty || rows.some((r) => !r.status);
  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { if ((window as { __smisSigningOut?: boolean }).__smisSigningOut) return; e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const set = (id: string, v: string) => { setVals((x) => ({ ...x, [id]: v })); setDirty(true); };
  const count = (v: string) => Object.values(vals).filter((x) => x === v).length;
  return (
    <ActionForm action={action} hideSubmit onSuccess={() => setDirty(false)}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">Tap <b>A</b> for absent, <b>L</b> late, <b>E</b> excused (e.g. sick bay, permission).</span>
        <button type="button" onClick={() => { setVals(Object.fromEntries(rows.map((r) => [r.id, "PRESENT"]))); setDirty(true); }} className="ml-auto rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">Mark all present</button>
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {rows.map((r, i) => (
          <div key={r.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 px-2 py-2 first:border-0 ${vals[r.id] === "ABSENT" ? "bg-red-50" : vals[r.id] !== "PRESENT" ? "bg-amber-50/60" : ""}`}>
            <span className="w-6 text-right text-xs text-slate-400">{i + 1}</span>
            <span className="min-w-0 flex-1 basis-40 text-sm">{r.label}{r.sub && <span className="block text-xs text-slate-500">{r.sub}</span>}</span>
            <div className="flex gap-1.5" role="radiogroup" aria-label={`Attendance for ${r.label}`}>
              {OPTS.map((o) => (
                <label key={o.v} title={o.name}>
                  <input type="radio" name={`s_${r.id}`} value={o.v} checked={vals[r.id] === o.v} onChange={() => set(r.id, o.v)} className="peer sr-only" />
                  <span className={`flex h-10 w-10 cursor-pointer select-none items-center justify-center rounded-md border border-slate-300 text-sm font-semibold text-slate-600 peer-checked:border-transparent peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 sm:h-8 sm:w-8 sm:text-xs ${o.c}`}>{o.l}</span>
                </label>
              ))}
            </div>
            {withTime && <input type="time" name={`in_${r.id}`} defaultValue={r.timeIn ?? ""} onChange={() => setDirty(true)} className="h-9 rounded border border-slate-300 px-1 text-xs" aria-label="Time in" />}
            <input name={`r_${r.id}`} defaultValue={r.remark ?? ""} onChange={() => setDirty(true)} placeholder="Remark (optional)" aria-label={`Remark for ${r.label}`}
              className={`h-9 basis-full rounded border border-slate-300 px-2 text-base sm:h-8 sm:basis-40 sm:text-xs ${vals[r.id] === "PRESENT" && !r.remark ? "hidden sm:block" : ""}`} />
          </div>
        ))}
      </div>
      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur">
        <span className="text-sm">
          <b className="text-emerald-700">{count("PRESENT")}</b> present · <b className="text-red-700">{count("ABSENT")}</b> absent · <b className="text-amber-700">{count("LATE")}</b> late · <b>{count("EXCUSED")}</b> excused
          {unsaved && <span className="ml-2 text-xs text-amber-700">not saved yet</span>}
        </span>
        <span className="ml-auto"><SubmitButton>Save register</SubmitButton></span>
      </div>
    </ActionForm>
  );
}
