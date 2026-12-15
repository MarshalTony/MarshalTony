"use client";
import * as React from "react";
import { Smartphone, Share, MoreVertical, X } from "lucide-react";
import { installKind, snoozed, type InstallKind } from "@/lib/install-app";
import type { InstallWindow } from "./register-sw";

const KEY = "smis-install-snoozed";

/**
 * "Add to home screen" for phones. Android Chrome: one tap opens the install question. iPhone/iPad: shows the two
 * steps (Share, then Add to Home Screen) — Safari has no button for it. Other Android browsers: the menu steps.
 * Hidden on computers and when the system is already opened from the home screen.
 * variant "card" (dashboard, portal: with Not now for 30 days) or "link" (sign-in page).
 */
export function InstallAppButton({ variant = "card", appName = "the school system" }: { variant?: "card" | "link"; appName?: string }) {
  const [kind, setKind] = React.useState<InstallKind>("none");
  const [help, setHelp] = React.useState(false);
  const [hidden, setHidden] = React.useState(false);

  React.useEffect(() => {
    const read = () => setKind(installKind({
      ua: navigator.userAgent,
      standalone: window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
      hasPrompt: !!(window as InstallWindow).__smisInstall,
      touch: navigator.maxTouchPoints > 1,
    }));
    read();
    if (variant === "card") { try { setHidden(snoozed(Number(localStorage.getItem(KEY)) || null, Date.now())); } catch { /* storage blocked */ } }
    window.addEventListener("smis:installable", read);
    const installed = () => setKind("none");
    window.addEventListener("smis:installed", installed);
    return () => { window.removeEventListener("smis:installable", read); window.removeEventListener("smis:installed", installed); };
  }, [variant]);

  if (kind === "none" || hidden) return null;

  async function add() {
    const ev = (window as InstallWindow).__smisInstall;
    if (kind === "prompt" && ev) {
      await ev.prompt();
      const { outcome } = await ev.userChoice;
      (window as InstallWindow).__smisInstall = undefined;
      if (outcome === "accepted") setKind("none");
      return;
    }
    setHelp((h) => !h);
  }
  const notNow = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } setHidden(true); };

  const steps = kind === "ios" ? (
    <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700" data-install-help>
      <li>Tap the <b>Share</b> button <Share className="inline h-4 w-4 align-text-bottom" aria-label="Share" /> (at the bottom of Safari, or at the top on iPad).</li>
      <li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
      <li className="text-slate-500">No Share button? Open this page in <b>Safari</b> first.</li>
    </ol>
  ) : (
    <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700" data-install-help>
      <li>Tap the browser menu <MoreVertical className="inline h-4 w-4 align-text-bottom" aria-label="menu" /> (top right).</li>
      <li>Tap <b>Add to Home screen</b> or <b>Install app</b>, then <b>Add</b> / <b>Install</b>.</li>
    </ol>
  );

  if (variant === "link") {
    return (
      <div className="mt-4 text-center">
        <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50">
          <Smartphone className="h-4 w-4" />Add to home screen
        </button>
        {help && <div className="mx-auto mt-2 max-w-xs text-left">{steps}</div>}
      </div>
    );
  }
  return (
    <div className="relative rounded-xl border border-brand-200 bg-brand-50 p-3 pr-9 sm:hidden" data-install-card>
      <button type="button" onClick={notNow} aria-label="Not now" className="absolute right-2 top-2 rounded p-1 text-slate-500 hover:bg-white"><X className="h-4 w-4" /></button>
      <div className="flex items-center gap-3">
        <Smartphone className="h-8 w-8 shrink-0 text-brand-700" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-brand-900">Put {appName} on your home screen</p>
          <p className="text-xs text-slate-600">Opens with one tap, full screen, with the school crest.</p>
        </div>
        <button type="button" onClick={add} className="shrink-0 rounded-lg bg-brand-700 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-800">{kind === "prompt" ? "Add" : help ? "Hide" : "How?"}</button>
      </div>
      {help && steps}
    </div>
  );
}
