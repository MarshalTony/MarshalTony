"use client";
import * as React from "react";

/**
 * Registers the service worker that makes the system installable as an app (see public/sw.js), and keeps Chrome's
 * install offer (`beforeinstallprompt`, fired once, maybe before the Add-to-home button is on screen) for that button.
 */
export function RegisterSW() {
  React.useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => { /* not supported / blocked */ });
    const keep = (e: Event) => { e.preventDefault(); (window as InstallWindow).__smisInstall = e as InstallEvent; window.dispatchEvent(new Event("smis:installable")); };
    const done = () => { (window as InstallWindow).__smisInstall = undefined; window.dispatchEvent(new Event("smis:installed")); };
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", keep); window.removeEventListener("appinstalled", done); };
  }, []);
  return null;
}

export type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
export type InstallWindow = Window & { __smisInstall?: InstallEvent };
