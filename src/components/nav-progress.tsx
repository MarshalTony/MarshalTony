"use client";
import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { NAV_START_EVENT } from "@/lib/nav-signal";

/**
 * Loading feedback everywhere, so nobody clicks twice:
 * - a thin bar at the top while a page is loading (links and Search/Apply filter forms);
 * - a second click on a link that is already loading is ignored;
 * - PDF / Excel / export links (/api/…) are locked for a few seconds with a "Preparing…" notice.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [active, setActive] = React.useState(false);
  const [width, setWidth] = React.useState(0);
  const pendingHref = React.useRef<string | null>(null);
  const timers = React.useRef<number[]>([]);

  const stop = React.useCallback(() => {
    timers.current.forEach((t) => window.clearInterval(t));
    timers.current = [];
    pendingHref.current = null;
    document.documentElement.removeAttribute("data-navigating");
    setWidth(100);
    window.setTimeout(() => { setActive(false); setWidth(0); }, 250);
  }, []);

  const start = React.useCallback((href: string) => {
    pendingHref.current = href;
    document.documentElement.setAttribute("data-navigating", "");
    setActive(true);
    setWidth(12);
    // Creep towards 90 % until the new page arrives; give up after 20 s (e.g. the server failed).
    const tick = window.setInterval(() => setWidth((w) => (w < 90 ? w + (90 - w) * 0.08 : w)), 200);
    const giveUp = window.setTimeout(stop, 20_000);
    timers.current.push(tick, giveUp);
  }, [stop]);

  // The new page is shown → finish the bar.
  React.useEffect(() => { if (pendingHref.current) stop(); }, [pathname, search, stop]);

  React.useEffect(() => {
    const busy = new Map<string, number>();
    const lockDownload = (a: HTMLAnchorElement, href: string) => {
      a.setAttribute("data-busy", "");
      a.setAttribute("aria-busy", "true");
      const pdf = /\/api\/(pdf|reports)\//.test(href) && !/format=(xlsx|csv)/.test(href);
      toast.loading(pdf ? "Preparing the PDF… it opens in a moment." : "Preparing your download…", { id: "download", duration: 6000 });
      busy.set(href, window.setTimeout(() => { busy.delete(href); a.removeAttribute("data-busy"); a.removeAttribute("aria-busy"); toast.dismiss("download"); }, 6000));
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("data-no-progress")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.protocol.startsWith("javascript")) return;
      const href = url.pathname + url.search;
      // Downloads and PDFs (open in a new tab or download): lock against repeat clicks.
      if (url.pathname.startsWith("/api/")) {
        if (busy.has(href)) { e.preventDefault(); return; }
        lockDownload(a, href);
        return;
      }
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download")) return;
      if (href === location.pathname + location.search) return; // same page (or just a #hash)
      if (pendingHref.current === href) { e.preventDefault(); return; } // already loading this page
      start(href);
    };
    // GET forms (filters: Search / Apply) navigate too.
    const onSubmit = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (e.defaultPrevented || (f.method || "get").toLowerCase() !== "get" || f.target === "_blank") return;
      const action = new URL(f.action || location.href, location.href);
      if (action.origin !== location.origin || action.pathname.startsWith("/api/")) return;
      if (pendingHref.current) { e.preventDefault(); return; } // a filter is already loading
      const q = new URLSearchParams();
      new FormData(f, e.submitter).forEach((v, k) => { if (typeof v === "string") q.append(k, v); });
      const target = action.pathname + (q.toString() ? `?${q}` : "");
      if (target === location.pathname + location.search) return; // nothing changed: the page will not move
      start(target);
    };
    // Pages changed in code (filters, search box, redirects after saving).
    const onSignal = (e: Event) => { const href = (e as CustomEvent<string>).detail; if (pendingHref.current !== href) start(href); };
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit);
    window.addEventListener(NAV_START_EVENT, onSignal);
    return () => {
      window.removeEventListener(NAV_START_EVENT, onSignal);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit);
      busy.forEach((t) => window.clearTimeout(t));
    };
  }, [start]);

  if (!active) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]" role="progressbar" aria-label="Loading page" aria-busy="true">
      <div className="h-full bg-brand-600 shadow-[0_0_8px_rgb(var(--brand-500))] transition-[width] duration-200 ease-out" style={{ width: `${width}%` }} />
    </div>
  );
}
