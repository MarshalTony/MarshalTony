import { Loader2 } from "lucide-react";

/** Shown at once while a page is being prepared on the server (the menu and top bar stay). */
export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-slate-500" role="status" aria-live="polite">
      <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      <p className="text-sm">Loading…</p>
    </div>
  );
}
