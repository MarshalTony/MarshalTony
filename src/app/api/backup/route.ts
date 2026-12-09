import { getCurrentUser, can } from "@/server/auth";
import { audit } from "@/server/audit";
import { backupFileParts, backupStamp, exportFiles, exportRecords } from "@/server/backup";

export const runtime = "nodejs";
export const maxDuration = 60;

const download = (body: Buffer, name: string) =>
  new Response(new Uint8Array(body), { headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });

/**
 * Backup download (Settings → Backup), in pieces small enough for the hosting limit:
 * - ?part=records (default): every table as JSON, gzipped; uploaded files listed without their contents.
 * - ?part=files&n=1…: the uploaded files' contents (photos, crest, signature…), about 3 MB per part.
 * Session and password-reset tokens are never exported. Every download is recorded in the audit log.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user, "backup.manage")) return new Response("Forbidden", { status: 403 });
  const url = new URL(req.url);

  if (url.searchParams.get("part") === "files") {
    const parts = await backupFileParts();
    const n = Number(url.searchParams.get("n")) || 1;
    const ids = parts[n - 1]?.map((f) => f.id);
    if (!ids) return new Response("That part does not exist (the files may have changed). Reload the Backup page.", { status: 404 });
    const { body, files } = await exportFiles(ids, n, parts.length);
    await audit(user.id, "BACKUP_DOWNLOAD", "Database", null, { part: "files", n, of: parts.length, files, bytes: body.length });
    return download(body, `smis-files-${backupStamp()}-part${n}of${parts.length}.json.gz`);
  }

  const { body, tables } = await exportRecords();
  await audit(user.id, "BACKUP_DOWNLOAD", "Database", null, { part: "records", tables, bytes: body.length });
  return download(body, `smis-records-${backupStamp()}.json.gz`);
}
