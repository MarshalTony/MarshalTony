"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Mail, MessageCircle, Square, Eye } from "lucide-react";
import { emailReportCards } from "@/server/actions/report-shares";
import { EMAIL_BATCH, SHARE_TEMPLATES, cardFileName, emailState, shareMessage } from "@/lib/report-share";
import { SharePdfButton, useCanShareFiles } from "./share-pdf-button";
import { WhatsAppNext } from "./whatsapp-next";
import { greetName, waLink } from "@/lib/whatsapp";
import { fmtDateTime } from "@/lib/utils";
import { Button } from "./ui/button";

type Row = {
  studentId: string; name: string; first: string; admissionNo: string; cls: string;
  parent: { name: string; phone: string | null; email: string | null; relationship: string } | null;
  link: string | null; emailTo: string | null; emailStatus: string | null; emailError: string | null; emailedAt: string | null;
  openedCount: number; lastOpenedAt: string | null;
};

const STATE_LABEL = { NO_EMAIL: "No email", NOT_SENT: "Not sent", SENT: "Sent", FAILED: "Failed", CHANGED: "Sent to old address" } as const;
const STATE_CLASS = { NO_EMAIL: "text-slate-400", NOT_SENT: "text-slate-600", SENT: "text-emerald-700", FAILED: "text-red-700", CHANGED: "text-amber-700" } as const;

/**
 * Email the cards a few at a time (each call renders and sends EMAIL_BATCH cards) with progress and Stop;
 * WhatsApp: one button per parent with the private link in the message (sent from the school's own WhatsApp).
 */
export function ReportCardSender({ examId, examLabel, school, emailReady, days, rows: initial, contactsHref = null }: {
  examId: string; examLabel: string; school: string; emailReady: boolean; days: number; rows: Row[];
  /** Parent contacts page for this class (when the user may edit parents). */
  contactsHref?: string | null;
}) {
  const router = useRouter();
  const [rows, setRows] = React.useState(initial);
  const [again, setAgain] = React.useState(false);
  const [busy, setBusy] = React.useState<{ done: number; total: number } | null>(null);
  const [note, setNote] = React.useState<string | null>(null);
  const stop = React.useRef(false);
  const [text, setText] = React.useState<string>(SHARE_TEMPLATES.whatsapp);
  const [opened, setOpened] = React.useState<Record<string, boolean>>({});
  const canShareFiles = useCanShareFiles();
  const storeKey = `smis-wa-card:${examId}`;
  React.useEffect(() => { try { setOpened(JSON.parse(localStorage.getItem(storeKey) ?? "{}")); } catch { /* private mode */ } }, [storeKey]);
  const markOpened = (k: string) => setOpened((d) => { const n = { ...d, [k]: true }; try { localStorage.setItem(storeKey, JSON.stringify(n)); } catch { /* ignore */ } return n; });

  const state = (r: Row) => emailState({ email: r.parent?.email ?? null, emailStatus: r.emailStatus, emailedAt: r.emailedAt ? new Date(r.emailedAt) : null, emailTo: r.emailTo });
  const withEmail = rows.filter((r) => r.parent?.email);
  const toSend = withEmail.filter((r) => again || state(r) !== "SENT");
  const sentCount = rows.filter((r) => state(r) === "SENT").length;
  const openedCount = rows.filter((r) => r.openedCount > 0).length;
  const varsOf = (r: Row) => ({ parent: greetName(r.parent?.name), student: r.name, first: r.first, class: r.cls, exam: examLabel, school, link: r.link ?? "" });

  async function sendAll() {
    const list = toSend.map((r) => r.studentId);
    if (!list.length) return;
    if (!window.confirm(`Email ${list.length} report card(s) to the parents now?`)) return;
    stop.current = false; setNote(null);
    setBusy({ done: 0, total: list.length });
    let sent = 0, failed = 0;
    for (let i = 0; i < list.length; i += EMAIL_BATCH) {
      if (stop.current) break;
      const chunk = list.slice(i, i + EMAIL_BATCH);
      const fd = new FormData();
      fd.set("examId", examId);
      chunk.forEach((id) => fd.append("studentIds[]", id));
      let res;
      try { res = await emailReportCards(null, fd); } catch { res = { ok: false, error: "Could not reach the server. Check the internet and press the button again — cards already sent are kept." }; }
      if (!res.ok) { setNote(res.error ?? "Sending stopped."); break; }
      const now = new Date().toISOString();
      const out = (res.data ?? []) as { studentId: string; status: string; error?: string }[];
      sent += out.filter((o) => o.status === "SENT").length;
      failed += out.filter((o) => o.status === "FAILED" || o.status === "NOT_CONFIGURED").length;
      setRows((rs) => rs.map((r) => {
        const o = out.find((x) => x.studentId === r.studentId);
        if (!o || o.status === "NO_EMAIL" || o.status === "NO_RESULT") return r;
        return { ...r, emailStatus: o.status, emailError: o.error ?? null, emailedAt: now, emailTo: r.parent?.email ?? null };
      }));
      setBusy({ done: Math.min(i + chunk.length, list.length), total: list.length });
    }
    setBusy(null);
    setNote((n) => n ?? `${sent} email(s) sent${failed ? `, ${failed} failed — see the red rows` : ""}${stop.current ? " (stopped)" : ""}.`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Learners", rows.length], ["Parent has email", withEmail.length], ["Emailed", sentCount], ["Parents opened the link", openedCount]].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">{k}</p><p className="text-xl font-semibold">{v}</p></div>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-1 flex items-center gap-2 font-semibold"><Mail className="h-4 w-4 text-brand-700" />By email (the card is attached as a PDF)</h2>
        {!emailReady ? <p className="text-sm text-amber-700">Email is not set up yet — see Messages → Connections. You can still use WhatsApp below.</p> : (
          <>
            <p className="mb-3 text-sm text-slate-600">Each parent with an email gets their own child&apos;s card, made from the latest saved marks, plus the private link. Gmail allows about 500 emails a day.</p>
            <div className="flex flex-wrap items-center gap-3">
              {busy ? (
                <>
                  <span className="text-sm font-medium">Sending {busy.done} of {busy.total}…</span>
                  <div className="h-2 w-48 overflow-hidden rounded bg-slate-100"><div className="h-full bg-brand-600 transition-all" style={{ width: `${(busy.done / Math.max(1, busy.total)) * 100}%` }} /></div>
                  <Button type="button" variant="outline" size="sm" onClick={() => { stop.current = true; }}><Square />Stop</Button>
                </>
              ) : (
                <Button type="button" onClick={sendAll} disabled={!toSend.length}><Mail />{toSend.length ? `Email ${toSend.length} card${toSend.length === 1 ? "" : "s"}` : withEmail.length ? "All cards emailed" : "No parent emails yet"}</Button>
              )}
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} disabled={!!busy} />Also send again to parents already emailed</label>
            </div>
            {note && <p className="mt-2 text-sm text-slate-700">{note}</p>}
            {withEmail.length < rows.length && <p className="mt-2 text-xs text-slate-500">{rows.length - withEmail.length} parent(s) have no email address — use WhatsApp for them, or add their emails.</p>}
          </>
        )}
      </div>
      {(withEmail.length < rows.length || rows.some((r) => !r.parent?.phone)) && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {rows.filter((r) => !r.parent).length} learner(s) have no parent recorded, {rows.filter((r) => !r.parent?.email).length} no parent email.{" "}
          {contactsHref ? <Link className="font-medium text-brand-700 underline" href={contactsHref}>Add parents&apos; phones and emails for this class</Link> : "Ask the office to add the parents' phones and emails (Students → Manage → Parent contacts)."}
        </p>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-1 flex items-center gap-2 font-semibold"><MessageCircle className="h-4 w-4 text-emerald-600" />By WhatsApp (a private link that opens the card)</h2>
        <p className="mb-2 text-sm text-slate-600">Each button opens WhatsApp with the message ready for that parent — press Send in WhatsApp. Use the school&apos;s WhatsApp on this phone or computer. Links work for {days} days and only open that one learner&apos;s card.</p>
        <p className="mb-2 text-sm text-slate-600"><b>Send the PDF itself:</b> on a phone, <i>Share PDF</i> opens the share menu with the card attached — choose WhatsApp, then the parent&apos;s chat, and press Send.{!canShareFiles && " (This browser cannot share files — use the school phone, or Download PDF and attach it in WhatsApp.)"}</p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} aria-label="WhatsApp message" className="w-full rounded-md border border-slate-300 p-2 text-base sm:text-sm" />
        <p className="mt-1 text-xs text-slate-500">Blanks: <code>{"{parent}"}</code> <code>{"{first}"}</code> <code>{"{student}"}</code> <code>{"{class}"}</code> <code>{"{exam}"}</code> <code>{"{school}"}</code> <code>{"{link}"}</code>{!text.includes("{link}") && <b className="ml-2 text-red-700">Keep {"{link}"} in the message, or parents get no card.</b>}</p>
      </div>

      <WhatsAppNext
        items={rows.map((r) => ({ key: r.studentId, title: r.parent?.name ?? "", sub: `${r.name} · ${r.cls}${r.parent?.phone ? ` · ${r.parent.phone}` : ""}`, href: r.parent?.phone && r.link ? waLink(r.parent.phone, shareMessage(text, varsOf(r))) : null }))}
        done={opened} onDone={markOpened}
        onReset={() => setOpened((d) => { const n = Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith("pdf:"))); try { localStorage.setItem(storeKey, JSON.stringify(n)); } catch { /* ignore */ } return n; })} />

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Learner</th><th className="px-3 py-2">Main parent</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">WhatsApp</th><th className="px-3 py-2">Opened</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const st = state(r);
              const href = r.parent?.phone && r.link ? waLink(r.parent.phone, shareMessage(text, varsOf(r))) : null;
              return (
                <tr key={r.studentId} className="border-t border-slate-100 align-top">
                  <td className="px-3 py-2 text-xs text-slate-400">{i + 1}</td>
                  <td className="px-3 py-2"><b>{r.name}</b><span className="block text-xs text-slate-500">{r.admissionNo} · {r.cls}</span></td>
                  <td className="px-3 py-2">{r.parent ? <>{r.parent.name} <span className="text-xs text-slate-500">({r.parent.relationship})</span><span className="block text-xs text-slate-500">{[r.parent.phone, r.parent.email].filter(Boolean).join(" · ") || "No phone or email"}</span></> : <span className="text-red-700">No parent recorded</span>}</td>
                  <td className={`px-3 py-2 ${STATE_CLASS[st]}`}>
                    {st === "SENT" || st === "CHANGED" ? <Check className="mr-1 inline h-4 w-4" /> : null}{STATE_LABEL[st]}
                    {r.emailedAt && st !== "NOT_SENT" && st !== "NO_EMAIL" && <span className="block text-xs text-slate-500">{fmtDateTime(r.emailedAt)}</span>}
                    {st === "FAILED" && r.emailError && <span className="block max-w-56 text-xs">{r.emailError}</span>}
                  </td>
                  <td className="px-3 py-2">
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" data-no-progress onClick={() => markOpened(r.studentId)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${opened[r.studentId] ? "border border-emerald-300 text-emerald-800" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}>
                        {opened[r.studentId] ? <Check className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}{opened[r.studentId] ? "Opened" : "WhatsApp"}
                      </a>
                    ) : <span className="text-xs text-slate-400">{r.parent?.phone ? "Phone not usable" : "No phone"}</span>}
                    {r.link && <div className="mt-1.5"><SharePdfButton url={r.link} fileName={cardFileName(r.name, examLabel)} canShare={canShareFiles}
                      text={`Dear ${greetName(r.parent?.name)}, here is ${r.first}'s report card for ${examLabel} (${r.cls}) from ${school}.`} onShared={() => markOpened(`pdf:${r.studentId}`)} shared={!!opened[`pdf:${r.studentId}`]} /></div>}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {r.openedCount > 0 ? <span className="text-emerald-700"><Eye className="mr-1 inline h-3.5 w-3.5" />{r.openedCount}×<span className="block text-slate-500">{fmtDateTime(r.lastOpenedAt)}</span></span> : <span className="text-slate-400">—</span>}
                    {r.link && <a href={r.link} target="_blank" rel="noopener" data-no-progress className="block text-brand-700 hover:underline">Check the card</a>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
