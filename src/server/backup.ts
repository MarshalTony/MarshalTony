import "server-only";
import zlib from "node:zlib";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fileParts } from "@/lib/backup";
import { audit } from "@/server/audit";
import { channelConfigured, sendMessage } from "@/server/messaging";

/** Uploaded files stored in the database, split into download parts (see FILE_PART_BYTES). */
export async function backupFileParts() {
  const rows = await prisma.$queryRaw<{ id: string; bytes: number }[]>`
    SELECT id, COALESCE(octet_length(data), 0)::int AS bytes FROM "StoredFile" WHERE data IS NOT NULL`;
  return fileParts(rows);
}

/** JSON (bytes as {base64}) and gzip — the format of every backup file. */
export const gzipJson = (o: unknown) =>
  zlib.gzipSync(JSON.stringify(o, (_k, v) => (v instanceof Uint8Array ? { base64: Buffer.from(v).toString("base64") } : v)));

export const backupStamp = (d = new Date()) => d.toISOString().slice(0, 16).replace(/[:T]/g, "-");

/** Every table except sign-in sessions and password-reset links; StoredFile without its contents. */
export async function exportRecords(exportedAt = new Date().toISOString()) {
  const skip = new Set(["Session", "PasswordResetToken"]);
  const data: Record<string, unknown[]> = {};
  for (const m of Prisma.dmmf.datamodel.models) {
    if (skip.has(m.name)) continue;
    const delegate = (prisma as any)[m.name.charAt(0).toLowerCase() + m.name.slice(1)];
    data[m.name] = m.name === "StoredFile" ? await delegate.findMany({ omit: { data: true } }) : await delegate.findMany();
  }
  return { body: gzipJson({ format: "smis-export-v2", exportedAt, note: "Uploaded file contents are in the separate smis-files parts.", data }), tables: Object.keys(data).length };
}

/** Contents of the given uploaded files (or all of them). */
export async function exportFiles(ids: string[] | null, part = 1, of = 1, exportedAt = new Date().toISOString()) {
  const files = await prisma.storedFile.findMany({ where: ids ? { id: { in: ids } } : { data: { not: null } } });
  return { body: gzipJson({ format: "smis-files-v1", exportedAt, part, of, files }), files: files.length };
}

/** Gmail refuses messages over 25 MB (attachments grow by a third when sent), so stay well below. */
const EMAIL_LIMIT = 17 * 1024 * 1024;
/** Who receives the nightly copy: BACKUP_EMAIL_TO, else the school's own sending address. */
export const backupEmailTo = () => (process.env.BACKUP_EMAIL_TO || process.env.SMTP_USER || "").trim();

/**
 * Nightly backup by email (Vercel cron → /api/cron/backup-email): records + uploaded files as two attachments
 * to the school's own mailbox. At most one per 20 hours per address, so calling the address again sends nothing.
 */
export async function emailNightlyBackup(now = new Date()): Promise<{ status: "SENT" | "SKIPPED" | "FAILED"; reason?: string; bytes?: number }> {
  const to = backupEmailTo();
  if (!channelConfigured("EMAIL") || !to) return { status: "SKIPPED", reason: "Email is not set up" };
  const recent = await prisma.auditLog.findFirst({ where: { action: "BACKUP_EMAIL", AND: [{ details: { path: ["status"], equals: "SENT" } }, { details: { path: ["to"], equals: to } }], createdAt: { gt: new Date(now.getTime() - 20 * 3600_000) } }, select: { id: true } });
  if (recent) return { status: "SKIPPED", reason: "Already sent in the last 20 hours" };

  const exportedAt = now.toISOString();
  const stamp = backupStamp(now);
  const records = await exportRecords(exportedAt);
  const files = await exportFiles(null, 1, 1, exportedAt);
  const attachments = [{ filename: `smis-records-${stamp}.json.gz`, content: records.body, contentType: "application/gzip" }];
  const withFiles = records.body.length + files.body.length <= EMAIL_LIMIT;
  if (withFiles) attachments.push({ filename: `smis-files-${stamp}-part1of1.json.gz`, content: files.body, contentType: "application/gzip" });
  const bytes = attachments.reduce((n, a) => n + a.content.length, 0);
  if (bytes > EMAIL_LIMIT) {
    await audit(null, "BACKUP_EMAIL", "Database", null, { status: "FAILED", reason: "too large", bytes });
    return { status: "FAILED", reason: "The backup is too large for email", bytes };
  }
  const [students, parents, marks] = await Promise.all([prisma.student.count(), prisma.guardian.count(), prisma.mark.count()]);
  const msg = await sendMessage({
    channel: "EMAIL", to, toName: "School backup", category: "BACKUP", attachments,
    subject: `SMIS nightly backup ${exportedAt.slice(0, 10)}`,
    body: [
      "Automatic nightly backup of the school system (SMIS).",
      `Records: ${students.toLocaleString()} students, ${parents.toLocaleString()} parents, ${marks.toLocaleString()} marks, ${records.tables} tables.`,
      withFiles ? `Uploaded files (photos, crest, signatures): ${files.files} files, attached.` : "Uploaded files were too large for email this time: download them from Settings → Backup.",
      "",
      "Keep this email. It contains personal data of students and parents: do not forward it.",
      "To restore from it, contact the system administrator.",
    ].join("\n"),
  });
  const status = msg.status === "SENT" ? "SENT" : "FAILED";
  await audit(null, "BACKUP_EMAIL", "Database", null, { status, to, bytes, files: withFiles ? files.files : 0, error: msg.error ?? undefined });
  return { status, bytes, reason: msg.error ?? undefined };
}
