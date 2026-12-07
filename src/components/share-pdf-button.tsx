"use client";
import * as React from "react";
import { Check, Download, Loader2, Share2 } from "lucide-react";

type State = { kind: "idle" } | { kind: "loading" } | { kind: "ready"; file: File } | { kind: "shared" } | { kind: "error"; message: string };

/** Whether this browser can share a PDF file (phones: Android Chrome, iPhone Safari). Computers mostly cannot. */
export function useCanShareFiles() {
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    try {
      const f = new File([new Blob(["%PDF"], { type: "application/pdf" })], "x.pdf", { type: "application/pdf" });
      setOk(typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [f] }));
    } catch { setOk(false); }
  }, []);
  return ok;
}

/**
 * Fetches the card PDF and opens the phone's share menu with the file attached (choose WhatsApp → the parent's chat → Send).
 * Phones only allow the share menu right after a tap; if fetching took too long the button asks for a second tap.
 * Where files cannot be shared (most computers) it is a plain Download link instead.
 */
export function SharePdfButton({ url, fileName, text, canShare, onShared, shared = false }: { url: string; fileName: string; text: string; canShare: boolean; onShared?: () => void; /** Shared before (kept on this phone). */ shared?: boolean }) {
  const [state, setState] = React.useState<State>({ kind: "idle" });
  const cls = "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium";
  if (!canShare)
    return <a href={url} download={fileName} data-no-progress className={`${cls} border-slate-300 text-slate-700 hover:bg-slate-50`}><Download className="h-4 w-4" />Download PDF</a>;

  async function share(file: File) {
    try {
      await navigator.share({ files: [file], text, title: fileName.replace(/\.pdf$/, "") });
      setState({ kind: "shared" });
      onShared?.();
    } catch (e) {
      const name = (e as Error)?.name;
      if (name === "AbortError") setState({ kind: "ready", file }); // closed the share menu — can try again
      else if (name === "NotAllowedError") setState({ kind: "ready", file }); // tap needed again
      else setState({ kind: "error", message: "Could not share. Try Download instead." });
    }
  }
  async function onClick() {
    if (state.kind === "ready") return share(state.file);
    if (state.kind === "loading") return;
    setState({ kind: "loading" });
    try {
      const res = await fetch(url, { credentials: "same-origin" });
      if (!res.ok || !(res.headers.get("Content-Type") ?? "").includes("pdf")) throw new Error(String(res.status));
      const file = new File([await res.blob()], fileName, { type: "application/pdf" });
      await share(file);
    } catch {
      setState({ kind: "error", message: "Could not get the card. Check the internet and try again." });
    }
  }
  const done = state.kind === "shared" || (state.kind === "idle" && shared);
  const label = state.kind === "loading" ? "Preparing…" : state.kind === "ready" ? "Tap to share" : done ? "Shared · again" : "Share PDF";
  return (
    <span className="inline-flex flex-col gap-0.5">
      <button type="button" onClick={onClick} disabled={state.kind === "loading"}
        className={`${cls} ${done ? "border-emerald-300 text-emerald-800" : state.kind === "ready" ? "border-amber-400 bg-amber-50 text-amber-900" : "border-emerald-600 text-emerald-700 hover:bg-emerald-50"}`}>
        {state.kind === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : done ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}{label}
      </button>
      {state.kind === "error" && <span className="max-w-40 text-xs text-red-700">{state.message}</span>}
    </span>
  );
}
