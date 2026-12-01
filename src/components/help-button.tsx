"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { CircleHelp, Printer, X } from "lucide-react";
import { GENERAL_HELP, helpFor } from "@/lib/help";

/** "Help" in the top bar: short steps for the page you are on, how to get around, and printable guides for your role. */
export function HelpButton({ guides, support }: { guides: { key: string; title: string }[]; support: { name: string | null; phone: string } | null }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const topic = helpFor(pathname);
  React.useEffect(() => setOpen(false), [pathname]);
  React.useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  const Steps = ({ steps }: { steps: string[] }) => (
    <ol className="space-y-2">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-2.5 text-sm leading-snug text-slate-700">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-700 text-[11px] font-semibold text-white">{i + 1}</span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-1 rounded-full p-2 text-slate-600 hover:bg-slate-100 sm:px-3" title="Help for this page" aria-label="Help" aria-expanded={open}>
        <CircleHelp className="h-5 w-5" /><span className="hidden text-sm font-medium sm:inline">Help</span>
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Help">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <p className="flex items-center gap-2 font-semibold"><CircleHelp className="h-5 w-5 text-brand-700" />Help</p>
              <button onClick={() => setOpen(false)} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close help"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
              {topic && (
                <section>
                  <p className="mb-0.5 text-xs font-semibold uppercase tracking-wide text-brand-700">On this page</p>
                  <h2 className="mb-3 text-lg font-semibold">{topic.title}</h2>
                  <Steps steps={topic.steps} />
                  {topic.tips && <ul className="mt-3 space-y-1.5 rounded-md bg-amber-50 p-3 text-sm text-amber-900">{topic.tips.map((t, i) => <li key={i}>💡 {t}</li>)}</ul>}
                </section>
              )}
              <section>
                <h2 className="mb-3 text-base font-semibold">{GENERAL_HELP.title}</h2>
                <Steps steps={GENERAL_HELP.steps} />
              </section>
              {guides.length > 0 && (
                <section>
                  <h2 className="mb-1 text-base font-semibold">Printable guides</h2>
                  <p className="mb-2 text-sm text-slate-600">One page each, with the steps for daily jobs — print them for training.</p>
                  <div className="flex flex-wrap gap-2">
                    {guides.map((g) => <a key={g.key} href={`/api/pdf/guide?role=${g.key}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm hover:bg-slate-50"><Printer className="h-4 w-4" />{g.title}</a>)}
                    {guides.length > 1 && <a href="/api/pdf/guide?role=all" target="_blank" className="inline-flex items-center gap-1.5 rounded-md border border-brand-300 bg-brand-50 px-2.5 py-1.5 text-sm font-medium text-brand-800 hover:bg-brand-100"><Printer className="h-4 w-4" />All guides</a>}
                  </div>
                </section>
              )}
            </div>
            {support && (
              <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                Still stuck? Call {support.name ?? "the system administrator"}: <a href={`tel:${support.phone.replace(/\s/g, "")}`} className="font-medium text-brand-700 underline">{support.phone}</a>
              </div>
            )}
          </aside>
        </div>,
        document.body,
      )}
    </>
  );
}
