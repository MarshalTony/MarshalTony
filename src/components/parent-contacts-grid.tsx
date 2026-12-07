"use client";
import * as React from "react";
import { ActionForm, SubmitButton } from "./forms";
import type { ActionResult } from "@/server/action";

export type ContactGridRow = {
  studentId: string; admissionNo: string; name: string; guardianId: string | null;
  fullName: string; relationship: string; phone: string; email: string; shared: number;
};
const keys = ["fullName", "relationship", "phone", "email"] as const;
const same = (a: ContactGridRow, b: ContactGridRow) => keys.every((k) => a[k].trim() === b[k].trim());
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ()-]{9,20}$/;

/** What is wrong with a row (empty = fine). Empty rows without a parent are fine. */
function problem(r: ContactGridRow): string {
  const name = r.fullName.trim(), phone = r.phone.trim(), email = r.email.trim();
  if (!r.guardianId && !name && !phone && !email) return "";
  if (!name) return "Name missing";
  if (!phone) return "Phone missing";
  if (!PHONE.test(phone)) return "Not a phone number";
  if (email && !EMAIL.test(email)) return "Not an email address";
  return "";
}

const cell = "h-8 w-full min-w-0 rounded border px-1.5 text-sm focus:border-brand-500 focus:outline-none";

/** One row per learner: the main parent's name, relationship, phone and email. Changed rows turn yellow; Save sends only those. */
export function ParentContactsGrid({ action, rows: initial }: { action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>; rows: ContactGridRow[] }) {
  const [rows, setRows] = React.useState(initial);
  const [base, setBase] = React.useState(initial);
  const [show, setShow] = React.useState<"all" | "noEmail" | "noParent">("all");
  React.useEffect(() => { setRows(initial); setBase(initial); }, [initial]);
  const baseBy = React.useMemo(() => new Map(base.map((r) => [r.studentId, r])), [base]);
  const dirty = rows.filter((r) => !same(r, baseBy.get(r.studentId)!));
  const bad = dirty.filter((r) => problem(r));
  const set = (id: string, patch: Partial<ContactGridRow>) => setRows((rs) => rs.map((r) => (r.studentId === id ? { ...r, ...patch } : r)));

  React.useEffect(() => {
    if (!dirty.length) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty.length]);

  const noEmail = base.filter((r) => !r.email).length;
  const noParent = base.filter((r) => !r.guardianId).length;
  const visible = rows.filter((r) => {
    const b = baseBy.get(r.studentId)!;
    return show === "all" || (show === "noEmail" ? !b.email : !b.guardianId) || !same(r, b);
  });
  const chip = (k: typeof show, label: string) => (
    <button type="button" onClick={() => setShow(k)} className={`rounded-full border px-3 py-1 text-xs ${show === k ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}>{label}</button>
  );

  return (
    <ActionForm action={action} hideSubmit onSuccess={() => setBase(rows)}>
      <input type="hidden" name="rows" value={JSON.stringify(dirty.map(({ studentId, guardianId, fullName, relationship, phone, email }) => ({ studentId, guardianId, fullName, relationship, phone, email })))} />
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {chip("all", `Everyone (${base.length})`)}
        {chip("noEmail", `No email (${noEmail})`)}
        {chip("noParent", `No parent (${noParent})`)}
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="px-2 py-2 text-left">Learner</th>
              <th className="px-2 py-2 text-left">Parent&apos;s name</th>
              <th className="px-2 py-2 text-left">Relationship</th>
              <th className="px-2 py-2 text-left">Phone</th>
              <th className="px-2 py-2 text-left">Email</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const changed = !same(r, baseBy.get(r.studentId)!);
              const p = changed ? problem(r) : "";
              return (
                <tr key={r.studentId} className={`border-t border-slate-100 ${changed ? "bg-amber-50" : ""}`}>
                  <td className="px-2 py-1 align-top">
                    <div className="font-medium">{r.name}</div>
                    <div className="text-xs text-slate-500">{r.admissionNo}</div>
                    {p && <div className="text-xs font-medium text-red-700">{p}</div>}
                  </td>
                  <td className="px-2 py-1 align-top">
                    <input aria-label={`Parent of ${r.name}`} className={`${cell} border-slate-300`} value={r.fullName} placeholder={r.guardianId ? "" : "No parent yet"} onChange={(e) => set(r.studentId, { fullName: e.target.value })} />
                    {r.shared > 0 && <div className="text-[11px] text-slate-500">Also parent of {r.shared} other learner{r.shared === 1 ? "" : "s"}</div>}
                  </td>
                  <td className="px-2 py-1 align-top">
                    <select aria-label={`Relationship for ${r.name}`} className={`${cell} border-slate-300 bg-white`} value={r.relationship} onChange={(e) => set(r.studentId, { relationship: e.target.value })}>
                      <option value="">—</option>
                      {[...new Set(["Father", "Mother", "Guardian", "Sponsor", "Parent", "Other", r.relationship].filter(Boolean))].map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </td>
                  <td className="px-2 py-1 align-top">
                    <input aria-label={`Phone for ${r.name}`} type="tel" inputMode="tel" className={`${cell} border-slate-300`} value={r.phone} placeholder="07…" onChange={(e) => set(r.studentId, { phone: e.target.value })} />
                  </td>
                  <td className="px-2 py-1 align-top">
                    <input aria-label={`Email for ${r.name}`} type="email" inputMode="email" autoCapitalize="none" className={`${cell} ${r.email ? "border-slate-300" : "border-amber-400"}`} value={r.email} placeholder="name@gmail.com" onChange={(e) => set(r.studentId, { email: e.target.value })} />
                  </td>
                </tr>
              );
            })}
            {!visible.length && <tr><td colSpan={5} className="px-2 py-6 text-center text-slate-500">Nobody in this list.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="sticky bottom-0 z-10 mt-3 flex items-center justify-end gap-3 border-t border-slate-200 bg-white/95 py-2">
        <span className="text-sm text-slate-600">{bad.length ? `${bad.length} row${bad.length === 1 ? "" : "s"} to fix` : dirty.length ? `${dirty.length} not saved yet` : "All saved"}</span>
        <SubmitButton size="sm" disabled={!dirty.length || bad.length > 0}>Save {dirty.length || ""} change{dirty.length === 1 ? "" : "s"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
