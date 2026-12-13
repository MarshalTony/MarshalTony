"use client";
import * as React from "react";
import { ActionForm } from "./forms";
import { SaveBar } from "./save-bar";
import { useDraft } from "./use-draft";
import type { ActionResult } from "@/server/action";
import { activityAverage, bandFor, validActivityScore, type Band } from "@/lib/cbc";
import { norm } from "@/lib/drafts";
import { autoRemark } from "@/lib/competency-remark";
import { addPhrase, addSkill } from "@/lib/generic-skills";

type Row = { id: string; admissionNo: string; name: string; scores: Record<string, string>; remark: string };

/**
 * Activities of Integration scores (out of 3) and competency remarks for one stream × subject. Unsaved work is kept on
 * the device until saved; the learner column stays visible when scrolling sideways; the save bar stays in reach.
 */
export function ActivityGrid({
  action, activities, rows, bands, hidden, readOnly, subjectId, skills = [], phrases = [],
}: {
  action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  activities: { id: string; title: string }[]; rows: Row[]; bands: Band[]; hidden: Record<string, string>; readOnly: boolean;
  /** Subject of the sheet — with the learner id it keeps automatic remarks the same as on the report card. */
  subjectId: string;
  /** Generic skills (Comment Bank) a teacher can add to a remark. */
  skills?: { name: string; description: string }[];
  /** Ready-made remarks (Comment Bank) for teachers who prefer to pick rather than type. */
  phrases?: string[];
}) {
  // Cells: "s:<activityId>_<studentId>" for scores, "r:<studentId>" for remarks.
  const server = React.useMemo(() => {
    const v: Record<string, string> = {};
    for (const r of rows) {
      for (const a of activities) v[`s:${a.id}_${r.id}`] = r.scores[a.id] ?? "";
      v[`r:${r.id}`] = r.remark ?? "";
    }
    return v;
  }, [rows, activities]);
  const key = `smis-draft:activities:${JSON.stringify(hidden)}:${activities.map((a) => a.id).join(",")}`;
  const { values: vals, set, unsaved, notice, discard } = useDraft(key, server);
  const scoreKeys = Object.keys(vals).filter((k) => k.startsWith("s:"));
  const invalid = scoreKeys.filter((k) => validActivityScore(vals[k]) === "invalid").length;
  const filled = scoreKeys.filter((k) => vals[k].trim() !== "").length;
  const total = rows.length * activities.length;
  const refs = React.useRef<Record<string, HTMLInputElement | null>>({});
  const [fillMsg, setFillMsg] = React.useState<string | null>(null);
  const remarkFor = (rowId: string) => autoRemark(
    activities.map((a) => { const x = validActivityScore(vals[`s:${a.id}_${rowId}`] ?? ""); return { title: a.title, score: typeof x === "number" ? x : null }; }),
    bands, `${rowId}:${subjectId}`,
  );
  // Writes a remark (from the scores on screen) into every empty remark box; the teacher can edit, then Save.
  function fillRemarks() {
    let n = 0, noScore = 0;
    for (const r of rows) {
      if ((vals[`r:${r.id}`] ?? "").trim()) continue;
      const text = remarkFor(r.id);
      if (text) { set(`r:${r.id}`, text); n++; } else noScore++;
    }
    setFillMsg(n ? `${n} remark${n === 1 ? "" : "s"} written — check them, edit any you like, then Save.${noScore ? ` ${noScore} learner${noScore === 1 ? " has" : "s have"} no scores yet.` : ""}`
      : noScore ? "Enter scores first — remarks are written from the scores." : "Every learner already has a remark.");
  }

  return (
    <ActionForm action={action} hideSubmit>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {notice && !readOnly && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={discard} className="text-xs font-medium underline">Throw them away</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
        <span>{filled} / {total} scores entered</span>
        {invalid > 0 && <span className="font-medium text-red-700">{invalid} invalid (must be 0–3)</span>}
        <span className="text-xs">Score each chapter out of 3 (one decimal, e.g. 2.5). Leave blank if not assessed. Enter ↵ moves down.</span>
        {!readOnly && (
          <button type="button" onClick={fillRemarks} className="ml-auto rounded-md border border-brand-300 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-800 hover:bg-brand-100">
            Fill empty remarks
          </button>
        )}
      </div>
      {fillMsg && <p role="status" className="text-xs text-brand-800">{fillMsg}</p>}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="hidden p-2 text-left sm:table-cell">#</th>
              <th className="sticky left-0 z-10 bg-slate-50 p-2 text-left">Learner</th>
              {activities.map((a, i) => <th key={a.id} className="min-w-[80px] p-2 text-center normal-case">{i + 1}. {a.title}<span className="block text-[10px] uppercase text-slate-400">/ 3</span></th>)}
              <th className="p-2 text-center">Avg</th>
              <th className="p-2 text-center">Idf</th>
              <th className="min-w-[200px] p-2 text-left">Competency remark</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => {
              const nums = activities.map((a) => validActivityScore(vals[`s:${a.id}_${r.id}`] ?? "")).map((x) => (typeof x === "number" ? x : null));
              const avg = activityAverage(nums);
              const band = bandFor(avg, bands);
              return (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="hidden p-2 text-slate-400 sm:table-cell">{ri + 1}</td>
                  <td className="sticky left-0 z-10 max-w-[9.5rem] bg-white p-2 leading-tight shadow-[1px_0_0_#e2e8f0] sm:max-w-none">{r.name}<span className="block font-mono text-[11px] text-slate-500">{r.admissionNo}</span></td>
                  {activities.map((a, ai) => {
                    const k = `s:${a.id}_${r.id}`;
                    const v = vals[k] ?? "";
                    const bad = validActivityScore(v) === "invalid";
                    const changed = norm(server[k] ?? "") !== norm(v);
                    return (
                      <td key={a.id} className="p-1 text-center">
                        <input
                          ref={(el) => { refs.current[`${ai}:${ri}`] = el; }}
                          name={`s_${a.id}_${r.id}`}
                          value={v}
                          disabled={readOnly}
                          inputMode="decimal"
                          enterKeyHint={ri < rows.length - 1 ? "next" : "done"}
                          autoComplete="off"
                          aria-label={`${a.title} score for ${r.name}`}
                          aria-invalid={bad}
                          onChange={(e) => set(k, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); refs.current[`${ai}:${ri + 1}`]?.focus(); }
                            if (e.key === "ArrowUp") { e.preventDefault(); refs.current[`${ai}:${ri - 1}`]?.focus(); }
                          }}
                          className={`h-11 w-16 rounded border px-2 text-center text-base sm:h-8 sm:text-sm ${bad ? "border-red-500 bg-red-50" : changed ? "border-amber-400 bg-amber-50/60" : "border-slate-300"} disabled:bg-slate-100`}
                        />
                      </td>
                    );
                  })}
                  <td className="p-2 text-center font-medium">{avg ?? "—"}</td>
                  <td className="p-2 text-center" title={band?.remark}>{band ? <span className="rounded bg-brand-50 px-1.5 py-0.5 text-xs font-semibold text-brand-800">{band.grade}</span> : "—"}</td>
                  <td className="p-1">
                    <input name={`r_${r.id}`} value={vals[`r:${r.id}`] ?? ""} onChange={(e) => set(`r:${r.id}`, e.target.value)} disabled={readOnly} maxLength={200}
                      placeholder={avg !== null ? "Empty = written automatically on the card" : "e.g. can present and critique the text"}
                      className={`h-11 w-full rounded border px-2 text-base sm:h-8 sm:text-xs disabled:bg-slate-100 ${norm(server[`r:${r.id}`] ?? "") !== norm(vals[`r:${r.id}`] ?? "") ? "border-amber-400 bg-amber-50/60" : "border-slate-300"}`}
                      aria-label={`Remark for ${r.name}`} />
                    {!readOnly && (phrases.length > 0 || skills.length > 0) && (
                      <select value="" aria-label={`Pick a remark or skill for ${r.name}`}
                        onChange={(e) => {
                          const v = e.target.value, cur = vals[`r:${r.id}`] ?? "";
                          if (v === "clear") set(`r:${r.id}`, "");
                          else if (v.startsWith("p:")) set(`r:${r.id}`, addPhrase(cur, v.slice(2)));
                          else if (v.startsWith("s:")) set(`r:${r.id}`, addSkill(cur, v.slice(2)));
                        }}
                        className="mt-1 h-9 w-full rounded border border-slate-200 bg-slate-50 px-1 text-xs text-slate-600 sm:h-7">
                        <option value="">+ Pick a remark or skill…</option>
                        {phrases.length > 0 && <optgroup label="Remarks">{phrases.map((ph) => <option key={ph} value={`p:${ph}`}>{ph}</option>)}</optgroup>}
                        {skills.length > 0 && <optgroup label="Generic skills (adds “shows …”)">{skills.map((sk) => <option key={sk.name} value={`s:${sk.name}`} title={sk.description}>{sk.name}</option>)}</optgroup>}
                        {(vals[`r:${r.id}`] ?? "").trim() !== "" && <option value="clear">✕ Clear this remark</option>}
                      </select>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!readOnly && <SaveBar unsaved={unsaved} disabled={invalid > 0} label="Save scores & remarks" />}
    </ActionForm>
  );
}
