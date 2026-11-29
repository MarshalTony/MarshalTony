"use client";
import * as React from "react";
import { ALIVE, TAB } from "./idle-guard";

/** On the sign-in pages: marks this tab as the one signing in, so the "browser was closed" check lets it through. */
export function MarkTab() {
  React.useEffect(() => {
    try { window.sessionStorage.setItem(TAB, "1"); window.localStorage.setItem(ALIVE, String(Date.now())); } catch { /* ignore */ }
  }, []);
  return null;
}
