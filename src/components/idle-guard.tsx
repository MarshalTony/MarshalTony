"use client";
import * as React from "react";
import { Clock } from "lucide-react";
import { IDLE_WARNING_SECONDS, secondsLeft } from "@/lib/idle";

const KEY = "smis-last-activity";
const OUT = "smis-signed-out";
/** Heartbeat of open tabs (localStorage) and "this tab was signed in" mark (sessionStorage, gone when the tab closes). */
export const ALIVE = "smis-tabs-alive";
export const TAB = "smis-tab";
const ALIVE_STALE_MS = 15_000;
const read = (k: string) => { try { return Number(window.localStorage.getItem(k)) || 0; } catch { return 0; } };
const write = (k: string, v: number) => { try { window.localStorage.setItem(k, String(v)); } catch { /* private mode */ } };

declare global { interface Window { __smisSigningOut?: boolean } }

/**
 * Automatic sign-out after `minutes` without mouse, keyboard or touch activity (Settings → Users).
 * Shares the last activity between open tabs, warns a minute before, tells the server "still working" about once a
 * minute while someone is active (so typing marks without saving never counts as idle), then signs out.
 * Unsaved marks stay on the device (see use-draft) and come back after signing in again.
 */
export function IdleGuard({ minutes, signOut, signOutClosed }: { minutes: number; signOut: () => Promise<void>; signOutClosed: () => Promise<void> }) {
  const [left, setLeft] = React.useState<number | null>(null);
  const last = React.useRef(0);
  const lastPing = React.useRef(0);
  const leaving = React.useRef(false);

  const leave = React.useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    window.__smisSigningOut = true; // lets the marks pages skip their "leave this page?" question
    write(OUT, Date.now());
    signOut().catch(() => { window.location.href = "/login?reason=idle"; });
  }, [signOut]);

  const ping = React.useCallback(async () => {
    lastPing.current = Date.now();
    try {
      const r = await fetch("/api/session/ping", { method: "POST", cache: "no-store" });
      if (r.status === 401) { window.__smisSigningOut = true; window.location.href = "/login?reason=idle"; }
    } catch { /* offline: the server check is generous, try again next minute */ }
  }, []);

  // Closing the browser (every tab) signs out: a fresh tab with no other tab open in the last few seconds,
  // and not the tab that signed in, means the system was closed — sign out instead of carrying on.
  React.useEffect(() => {
    let mine = false;
    try { mine = window.sessionStorage.getItem(TAB) === "1"; } catch { mine = true; }
    const others = Date.now() - read(ALIVE) < ALIVE_STALE_MS;
    if (!mine && !others) {
      leaving.current = true;
      window.__smisSigningOut = true;
      signOutClosed().catch(() => { window.location.href = "/login?reason=closed"; });
      return;
    }
    try { window.sessionStorage.setItem(TAB, "1"); } catch { /* ignore */ }
    write(ALIVE, Date.now());
    const beat = setInterval(() => write(ALIVE, Date.now()), 5000);
    return () => clearInterval(beat);
  }, [signOutClosed]);

  React.useEffect(() => {
    if (!minutes) return;
    const now = Date.now();
    last.current = Math.max(read(KEY), now);
    write(KEY, last.current);
    let lastWrite = 0;
    const active = () => {
      const t = Date.now();
      last.current = t;
      if (t - lastWrite > 5000) { write(KEY, t); lastWrite = t; }
    };
    const events = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll", "input"] as const;
    for (const e of events) window.addEventListener(e, active, { passive: true, capture: true });
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) last.current = Math.max(last.current, Number(e.newValue) || 0);
      if (e.key === OUT && !leaving.current) { window.__smisSigningOut = true; window.location.href = "/login?reason=idle"; }
    };
    window.addEventListener("storage", onStorage);
    const tick = setInterval(() => {
      const shared = Math.max(last.current, read(KEY));
      last.current = shared;
      const s = secondsLeft(shared, Date.now(), minutes)!;
      setLeft(s <= IDLE_WARNING_SECONDS ? Math.max(0, s) : null);
      if (s <= 0) leave();
      // Active since the last "still working" call and a minute has passed → tell the server.
      else if (shared > lastPing.current && Date.now() - lastPing.current > 60_000) ping();
    }, 1000);
    return () => {
      clearInterval(tick);
      for (const e of events) window.removeEventListener(e, active, { capture: true });
      window.removeEventListener("storage", onStorage);
    };
  }, [minutes, leave, ping]);

  if (left === null) return null;
  const stay = () => { last.current = Date.now(); write(KEY, last.current); setLeft(null); ping(); };
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4" role="alertdialog" aria-modal="true" aria-labelledby="idle-title">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-xl">
        <Clock className="mx-auto h-10 w-10 text-amber-600" />
        <h2 id="idle-title" className="mt-3 text-lg font-semibold text-slate-900">Are you still there?</h2>
        <p className="mt-2 text-sm text-slate-600">
          For security you will be signed out in <b className="tabular-nums text-slate-900">{left}</b> second{left === 1 ? "" : "s"} because nothing has been done for a while.
        </p>
        <p className="mt-1 text-xs text-slate-500">Unsaved marks stay on this device and come back when you sign in again.</p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onClick={leave} className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">Sign out now</button>
          <button type="button" autoFocus onClick={stay} className="rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">Stay signed in</button>
        </div>
      </div>
    </div>
  );
}
