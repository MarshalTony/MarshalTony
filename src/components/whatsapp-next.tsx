"use client";
import * as React from "react";
import { MessageCircle, RotateCcw, SkipForward, CheckCircle2 } from "lucide-react";

export type QueueItem = { key: string; title: string; sub?: string; href: string | null };

/**
 * "Send to next parent": one big button that always points at the next parent not yet sent.
 * Tap → WhatsApp opens with the message → press Send → come back → the button already shows the next parent.
 * Free click-to-chat: the system cannot press Send in WhatsApp, so the person still sends each one.
 */
export function WhatsAppNext({ items, done, onDone, onReset, noun = "parent" }: {
  items: QueueItem[]; done: Record<string, boolean>; onDone: (key: string) => void; onReset?: () => void; noun?: string;
}) {
  const [skipped, setSkipped] = React.useState<Set<string>>(new Set());
  const usable = items.filter((i) => i.href);
  const sent = usable.filter((i) => done[i.key]).length;
  const queue = usable.filter((i) => !done[i.key] && !skipped.has(i.key));
  const next = queue[0] ?? null;
  const left = usable.length - sent;
  const pct = usable.length ? Math.round((sent / usable.length) * 100) : 0;
  if (!usable.length) return null;
  return (
    <div className="sticky top-14 z-20 rounded-lg border-2 border-emerald-500 bg-white p-3 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span><b>{sent}</b> of {usable.length} sent{skipped.size ? ` · ${skipped.size} skipped` : ""}</span>
        <div className="h-2 min-w-24 flex-1 overflow-hidden rounded bg-slate-100 sm:max-w-64"><div className="h-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} /></div>
      </div>
      {next ? (
        <div className="flex flex-wrap items-center gap-2">
          <a href={next.href!} target="_blank" rel="noopener noreferrer" data-no-progress onClick={() => onDone(next.key)}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-base font-semibold text-white hover:bg-emerald-700 sm:flex-none">
            <MessageCircle className="h-5 w-5 shrink-0" />
            <span className="text-left leading-tight">WhatsApp next: {next.title}{next.sub && <span className="block text-xs font-normal opacity-90">{next.sub}</span>}</span>
          </a>
          <button type="button" onClick={() => setSkipped((s) => new Set(s).add(next.key))} className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
            <SkipForward className="h-4 w-4" />Skip
          </button>
          <span className="w-full text-xs text-slate-500">Press it, press <b>Send</b> in WhatsApp, come back here — the next {noun} is ready. {left - 1 > 0 ? `${left - 1} more after this one.` : "This is the last one."}</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span className="font-medium">{left ? `Done, except ${skipped.size} skipped.` : `All ${usable.length} ${noun}s sent.`}</span>
          {skipped.size > 0 && <button type="button" onClick={() => setSkipped(new Set())} className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50">Go back to the skipped ones</button>}
          {onReset && <button type="button" onClick={() => { setSkipped(new Set()); onReset(); }} className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50"><RotateCcw className="h-4 w-4" />Start again</button>}
        </div>
      )}
    </div>
  );
}
