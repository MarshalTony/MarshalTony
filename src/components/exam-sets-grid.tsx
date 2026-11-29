"use client";
import * as React from "react";
import { Check, X } from "lucide-react";
import { ActionForm, SubmitButton } from "./forms";
import type { ActionResult } from "@/server/action";

type Cls = { id: string; name: string; level: string };
type Type = { id: string; code: string; label: string };

/** BOT → B.O.T, MOT → M.T (as the school writes them). */
const dotted = (code: string) => (code === "MOT" ? "M.T" : code === "BOT" || code === "EOT" ? code.split("").join(".") : code);

/**
 * Switch on, per class, which exam sets count on the term report (like "Considered exams" in other school systems).
 * Each row explains what the report card will do with the current choice.
 */
export function ExamSetsGrid({
  action, termId, classes, types, initial, created,
}: {
  action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  termId: string; classes: Cls[]; types: Type[]; initial: Record<string, string[]>; created: Record<string, string[]>;
}) {
  const [sets, setSets] = React.useState<Record<string, string[]>>(() => Object.fromEntries(classes.map((c) => [c.id, initial[c.id] ?? []])));
  const toggle = (classId: string, typeId: string) => setSets((p) => {
    const cur = new Set(p[classId] ?? []);
    if (cur.has(typeId)) cur.delete(typeId); else cur.add(typeId);
    return { ...p, [classId]: [...cur] };
  });
  const codeOf = (id: string) => dotted(types.find((t) => t.id === id)?.code ?? "?");
  const explain = (c: Cls) => {
    const on = types.filter((t) => sets[c.id]?.includes(t.id));
    if (on.length === 0) return c.level === "A_LEVEL" ? "Not set: every set of the term shows and is averaged." : "Not set: each report uses only its own exam.";
    if (on.length === 1) return `Only ${codeOf(on[0].id)} counts.`;
    return `Report = average of ${on.map((t) => codeOf(t.id)).join(" + ")} (÷ ${on.length}).`;
  };
  const groups = [
    { title: "New curriculum — S1 to S4", hint: "Exam part of the competency card (out of 80) = average of the sets switched on; activities add the other 20.", list: classes.filter((c) => c.level !== "A_LEVEL") },
    { title: "A-Level — S5 and S6", hint: "Each paper shows a column per set switched on; AVERAGE and the grades use them.", list: classes.filter((c) => c.level === "A_LEVEL") },
  ].filter((g) => g.list.length);

  return (
    <ActionForm action={action} hideSubmit>
      <input type="hidden" name="termId" value={termId} />
      <input type="hidden" name="sets" value={JSON.stringify(sets)} />
      {groups.map((g) => (
        <section key={g.title} className="rounded-lg border border-slate-200 bg-white">
          <header className="border-b border-slate-100 px-4 py-3">
            <h2 className="font-semibold text-slate-900">{g.title}</h2>
            <p className="text-xs text-slate-500">{g.hint}</p>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr><th className="p-3 text-left">Class</th>{types.map((t) => <th key={t.id} className="p-3 text-center" title={t.label}>{dotted(t.code)}</th>)}<th className="p-3 text-left normal-case">What the report does</th></tr>
              </thead>
              <tbody>
                {g.list.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="p-3 font-medium">{c.name}</td>
                    {types.map((t) => {
                      const on = sets[c.id]?.includes(t.id);
                      const exists = created[c.id]?.includes(t.id);
                      return (
                        <td key={t.id} className="p-2 text-center">
                          <button
                            type="button" role="switch" aria-checked={on} aria-label={`${t.label} counts for ${c.name}`} onClick={() => toggle(c.id, t.id)}
                            className={`inline-flex h-8 w-16 items-center rounded-md border p-0.5 transition ${on ? "border-brand-700 bg-brand-700" : "border-slate-300 bg-slate-100"}`}
                          >
                            <span className={`flex h-6 w-7 items-center justify-center rounded bg-white shadow-sm transition ${on ? "translate-x-7" : ""}`}>
                              {on ? <Check className="h-4 w-4 text-brand-700" /> : <X className="h-4 w-4 text-slate-400" />}
                            </span>
                          </button>
                          <span className={`mt-0.5 block text-[10px] ${exists ? "text-slate-400" : on ? "text-amber-700" : "text-slate-300"}`}>{exists ? "exam created" : on ? "no exam yet" : "—"}</span>
                        </td>
                      );
                    })}
                    <td className="p-3 text-xs text-slate-600">{explain(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">A missing mark or <b>ABS</b> in a set counts as 0 in the average; <b>EX</b> (exempted) is left out. Printing an earlier set&apos;s report (e.g. B.O.T) uses only the sets up to it.</p>
        <SubmitButton>Save exam sets</SubmitButton>
      </div>
    </ActionForm>
  );
}
