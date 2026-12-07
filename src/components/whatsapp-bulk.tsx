"use client";
import * as React from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { fillMessage, waLink } from "@/lib/whatsapp";
import { WhatsAppNext } from "./whatsapp-next";

type Row = { key: string; parent: string; phone: string; student: string; first: string; cls: string };

/** One message, many parents: a WhatsApp button per parent with the message personalised; ticks show who has been sent. */
export function WhatsAppBulk({ rows, school, initial, date }: { rows: Row[]; school: string; initial: string; date: string }) {
  const [text, setText] = React.useState(initial);
  const [done, setDone] = React.useState<Record<string, boolean>>({});
  const [copied, setCopied] = React.useState(false);
  const storeKey = `smis-wa-done:${date}`;
  React.useEffect(() => { try { setDone(JSON.parse(localStorage.getItem(storeKey) ?? "{}")); } catch { /* private mode */ } }, [storeKey]);
  const mark = (k: string) => setDone((d) => { const n = { ...d, [k]: true }; try { localStorage.setItem(storeKey, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  const reset = () => { setDone({}); try { localStorage.removeItem(storeKey); } catch { /* ignore */ } };
  const hrefOf = (r: Row) => waLink(r.phone, fillMessage(text, { parent: r.parent, student: r.student, first: r.first, class: r.cls, school, date }));
  const sent = rows.filter((r) => done[r.key]).length;
  const copyNumbers = async () => {
    const nums = [...new Set(rows.map((r) => r.phone))].join("\n");
    try { await navigator.clipboard.writeText(nums); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <label htmlFor="wa-text" className="mb-1 block text-sm font-medium">Message</label>
        <textarea id="wa-text" value={text} onChange={(e) => setText(e.target.value)} rows={4} className="w-full rounded-md border border-slate-300 p-2 text-base sm:text-sm" />
        <p className="mt-1 text-xs text-slate-500">Blanks filled for each parent: <code>{"{parent}"}</code> <code>{"{student}"}</code> <code>{"{first}"}</code> <code>{"{class}"}</code> <code>{"{school}"}</code> <code>{"{date}"}</code></p>
        <p className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-600"><b>Preview:</b> {rows[0] ? fillMessage(text, { parent: rows[0].parent, student: rows[0].student, first: rows[0].first, class: rows[0].cls, school, date }) : "—"}</p>
      </div>
      <WhatsAppNext items={rows.map((r) => ({ key: r.key, title: r.parent, sub: `${r.student} · ${r.cls} · ${r.phone}`, href: hrefOf(r) }))} done={done} onDone={mark} onReset={reset} />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span><b>{sent}</b> of {rows.length} sent</span>
        <button type="button" onClick={copyNumbers} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">{copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}{copied ? "Copied" : "Copy all numbers"}</button>
        <span className="text-xs text-slate-500">(to make a WhatsApp group or broadcast list on the school phone)</span>
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {rows.map((r, i) => {
          const href = hrefOf(r);
          return (
            <div key={r.key} className={`flex flex-wrap items-center gap-3 border-t border-slate-100 px-3 py-2 first:border-0 ${done[r.key] ? "bg-emerald-50/60" : ""}`}>
              <span className="w-6 text-right text-xs text-slate-400">{i + 1}</span>
              <span className="min-w-0 flex-1 text-sm"><b>{r.parent}</b> · {r.phone}<span className="block text-xs text-slate-500">{r.student} · {r.cls}</span></span>
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" data-no-progress onClick={() => mark(r.key)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium ${done[r.key] ? "border border-emerald-300 text-emerald-800" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}>
                  {done[r.key] ? <Check className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}{done[r.key] ? "Opened" : "WhatsApp"}
                </a>
              ) : <span className="text-xs text-red-700">Phone number not usable</span>}
            </div>
          );
        })}
        {rows.length === 0 && <p className="p-3 text-sm text-slate-500">No parents with a phone number here.</p>}
      </div>
    </div>
  );
}
