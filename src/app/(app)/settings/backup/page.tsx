import { Download, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/server/auth";
import { backupFileParts } from "@/server/backup";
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
  const [parts, last, counts] = await Promise.all([
    backupFileParts(),
    prisma.auditLog.findFirst({ where: { action: "BACKUP_DOWNLOAD" }, orderBy: { createdAt: "desc" }, include: { user: { select: { fullName: true } } } }),
    Promise.all([prisma.student.count(), prisma.staff.count(), prisma.mark.count(), prisma.guardian.count()]),
  ]);
  const [students, staff, marks, parents] = counts;
  const fileCount = parts.reduce((n, p) => n + p.length, 0);
  const fileBytes = parts.reduce((n, p) => n + p.reduce((s, f) => s + f.bytes, 0), 0);
  const days = last ? Math.floor((Date.now() - last.createdAt.getTime()) / 86400_000) : null;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle>Back up the school&apos;s data</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm text-slate-700">
          {days === null ? <Alert tone="warn">No backup has been downloaded yet. Download one now.</Alert>
            : days > 7 ? <Alert tone="warn">The last backup was {days} days ago ({fmtDateTime(last!.createdAt)}, by {last!.user?.fullName ?? "—"}). Download a new one.</Alert>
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
            <li>The files contain <b>personal data</b> of students and parents: never send them by e-mail or WhatsApp, and do not leave them on shared computers.</li>
            <li><b>No automatic backup is running yet.</b> The database is on Supabase&apos;s free plan, which does not keep daily backups you can restore; the nightly off-site copy has not been set up (it needs a storage account). Until then these downloads are the school&apos;s only backup.</li>
            <li>To bring data back from a backup, contact the system administrator: restoring replaces what is in the system and needs the Headteacher&apos;s written approval.</li>
          </ul>
          <p className="text-xs text-slate-500">Every download is recorded in the audit log (Settings → Audit &amp; logins). Sign-in sessions and password-reset links are never included; passwords are only in scrambled (hashed) form, as stored in the system.</p>
        </CardContent>
      </Card>
    </div>
  );
}
