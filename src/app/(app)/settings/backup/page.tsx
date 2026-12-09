import { Download, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { backupEmailTo, backupFileParts } from "@/server/backup";
import { channelConfigured } from "@/server/messaging";
import { fmtBytes } from "@/lib/backup";
import { fmtDateTime } from "@/lib/utils";
import { Alert, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * Settings → Backup: download a complete copy of the school's data — the records (one file) and the uploaded files
 * (photos, crest, signature) in parts small enough to download — and see when the last copy was taken.
 */
export default async function BackupPage() {
  await requirePage("backup.manage");
  const [parts, last, lastEmail, counts] = await Promise.all([
    backupFileParts(),
    prisma.auditLog.findFirst({ where: { action: "BACKUP_DOWNLOAD" }, orderBy: { createdAt: "desc" }, include: { user: { select: { fullName: true } } } }),
    prisma.auditLog.findFirst({ where: { action: "BACKUP_EMAIL" }, orderBy: { createdAt: "desc" } }),
    Promise.all([prisma.student.count(), prisma.staff.count(), prisma.mark.count(), prisma.guardian.count()]),
  ]);
  const [students, staff, marks, parents] = counts;
  const fileCount = parts.reduce((n, p) => n + p.length, 0);
  const fileBytes = parts.reduce((n, p) => n + p.reduce((s, f) => s + f.bytes, 0), 0);
  const days = last ? Math.floor((Date.now() - last.createdAt.getTime()) / 86400_000) : null;
  const emailTo = channelConfigured("EMAIL") ? backupEmailTo() : "";
  const emailInfo = (lastEmail?.details ?? {}) as { status?: string; error?: string; files?: number };
  const emailOk = emailInfo.status === "SENT";
  const emailHours = lastEmail ? (Date.now() - lastEmail.createdAt.getTime()) / 3600_000 : null;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle>Automatic backups (every night)</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm text-slate-700">
          {!emailTo ? <Alert tone="warn">The nightly backup email is off because email is not set up (SMS / Email / WhatsApp → Connections).</Alert>
            : !lastEmail ? <Alert tone="info">Every night at about 02:40 a copy of the records and uploaded files is emailed to <b>{emailTo}</b>. The first one has not gone out yet.</Alert>
            : emailOk && emailHours! < 36 ? <Alert tone="success">Last nightly backup email: {fmtDateTime(lastEmail.createdAt)} to <b>{emailTo}</b>{emailInfo.files ? `, with ${emailInfo.files} uploaded files` : ""}.</Alert>
            : <Alert tone="warn">{emailOk ? `The last nightly backup email went out on ${fmtDateTime(lastEmail.createdAt)} — none since. ` : `The last nightly backup email failed (${fmtDateTime(lastEmail.createdAt)}${emailInfo.error ? `: ${emailInfo.error}` : ""}). `}Download a backup below and tell the system administrator.</Alert>}
          <ul className="list-disc space-y-1 pl-5">
            <li><b>Email copy</b> — in the school mailbox ({emailTo || "not set up"}), subject <i>SMIS nightly backup</i>. Do not forward these emails: they contain personal data.</li>
            <li><b>Full database copy</b> — every night on GitHub (switched on once by the system administrator), locked with the school&apos;s backup passphrase and kept 90 days. This is the copy used to rebuild the system after a disaster. The headteacher must keep the passphrase safe: without it the copies cannot be opened.</li>
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Back up the school&apos;s data</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm text-slate-700">
          {days === null ? <Alert tone="warn">No backup has been downloaded yet. Download one now.</Alert>
            : days > 7 ? <Alert tone={emailOk && emailHours! < 36 ? "info" : "warn"}>The last backup was downloaded {days} days ago ({fmtDateTime(last!.createdAt)}, by {last!.user?.fullName ?? "—"}). Download a new one{emailOk && emailHours! < 36 ? " once a week to keep a copy off-line as well" : ""}.</Alert>
            : <Alert tone="success">Last backup: {fmtDateTime(last!.createdAt)}{last!.user ? `, by ${last!.user.fullName}` : ""}.</Alert>}
          <p>A full backup is <b>{1 + parts.length} file{parts.length ? "s" : ""}</b>. Download all of them, at the same time, and keep them together in one folder named with today&apos;s date.</p>
          <ol className="space-y-3">
            <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3">
              <span><b>1. Records</b> — every student, parent, staff member, mark, result, comment, setting and the audit log ({students.toLocaleString()} students, {parents.toLocaleString()} parents, {staff} staff, {marks.toLocaleString()} marks).</span>
              <Button asChild size="sm"><a href="/api/backup?part=records"><Download />Download records</a></Button>
            </li>
            {parts.map((p, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3">
                <span><b>{i + 2}. Uploaded files{parts.length > 1 ? ` — part ${i + 1} of ${parts.length}` : ""}</b> — photos, school crest, signature and documents ({p.length} file{p.length === 1 ? "" : "s"}, {fmtBytes(p.reduce((s, f) => s + f.bytes, 0))}).</span>
                <Button asChild size="sm" variant="outline"><a href={`/api/backup?part=files&n=${i + 1}`}><Download />Download part {i + 1}</a></Button>
              </li>
            ))}
            {parts.length === 0 && <li className="rounded-md border border-dashed border-slate-200 p-3 text-slate-500">No uploaded files yet.</li>}
          </ol>
          {fileCount > 0 && <p className="text-xs text-slate-500">{fileCount} uploaded file{fileCount === 1 ? "" : "s"} in total ({fmtBytes(fileBytes)}), split into parts of about 3 MB so each download works on the school&apos;s hosting.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-amber-600" />Keep it safe — and know what is (not) automatic</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-700">
          <ul className="list-disc space-y-1 pl-5">
            <li><b>Download a backup every week</b>, and always before a big import, a bulk delete or promotion at the end of the year.</li>
            <li>Keep at least the <b>last 4 weekly backups</b> in two places: e.g. an encrypted USB in the school safe and the school&apos;s private Google Drive.</li>
            <li>The files contain <b>personal data</b> of students and parents: do not send them by WhatsApp or to anyone outside the school, and do not leave them on shared computers.</li>
            <li>The database is on Supabase&apos;s free plan, which keeps no daily backups of its own — the two nightly copies above and these downloads are the school&apos;s backups.</li>
            <li>To bring data back from a backup, contact the system administrator: restoring replaces what is in the system and needs the Headteacher&apos;s written approval.</li>
          </ul>
          <p className="text-xs text-slate-500">Every download is recorded in the audit log (Settings → Audit &amp; logins). Sign-in sessions and password-reset links are never included; passwords are only in scrambled (hashed) form, as stored in the system.</p>
        </CardContent>
      </Card>
    </div>
  );
}
