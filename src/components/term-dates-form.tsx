"use client";
import * as React from "react";
import { ActionForm } from "./forms";
import { Label, Select } from "./ui/input";
import type { ActionResult } from "@/server/action";

type T = { id: string; label: string; start: string; end: string; next: string; suggestedNext: string | null; suggestedLabel: string | null };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dmy = (iso: string) => { if (!iso) return "—"; const [y, m, d] = iso.split("-"); return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`; };

/**
 * The two dates printed at the bottom of report cards — "This term has ended on …" and "Next term begins on …" —
 * for any term (the current one first), with a preview of the line as it will print.
 */
export function TermDatesForm({ action, terms, currentId }: { action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>; terms: T[]; currentId: string | null }) {
  const [id, setId] = React.useState(currentId ?? terms[0]?.id ?? "");
  const term = terms.find((t) => t.id === id);
  const [end, setEnd] = React.useState(term?.end ?? "");
  const [next, setNext] = React.useState(term?.next ?? "");
  React.useEffect(() => { setEnd(term?.end ?? ""); setNext(term?.next ?? ""); }, [term]);
  if (!term) return null;
  const input = "h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm";
  return (
    <ActionForm action={action} submitLabel="Save dates">
      <input type="hidden" name="termId" value={term.id} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="td-term">Term</Label>
          <Select id="td-term" value={id} onChange={(e) => setId(e.target.value)} className="w-full">
            {terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="td-end">This term closes on</Label>
          <input id="td-end" name="endDate" type="date" required value={end} min={term.start} onChange={(e) => setEnd(e.target.value)} className={input} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="td-next">Next term begins on</Label>
          <input id="td-next" name="nextTermStart" type="date" value={next} min={end || undefined} onChange={(e) => setNext(e.target.value)} className={input} />
          {term.suggestedNext && term.suggestedNext !== next && (
            <button type="button" onClick={() => setNext(term.suggestedNext!)} className="text-xs text-brand-700 underline">Use {dmy(term.suggestedNext)} ({term.suggestedLabel})</button>
          )}
        </div>
      </div>
      <p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">
        On report cards: <b>This Term has ended On</b> {dmy(end)} · <b>Next Term Begins On</b> {next ? dmy(next) : <span className="text-amber-700">not set (prints a dash)</span>}
      </p>
    </ActionForm>
  );
}
