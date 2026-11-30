import zlib from "node:zlib";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/server/auth";
import { audit } from "@/server/audit";
import { backupFileParts } from "@/server/backup";

export const runtime = "nodejs";
export const maxDuration = 60;

const json = (o: unknown) =>
  zlib.gzipSync(JSON.stringify(o, (_k, v) => (v instanceof Uint8Array ? { base64: Buffer.from(v).toString("base64") } : v)));
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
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
  const exportedAt = new Date().toISOString();

  if (url.searchParams.get("part") === "files") {
    const parts = await backupFileParts();
    const n = Number(url.searchParams.get("n")) || 1;
    const ids = parts[n - 1]?.map((f) => f.id);
    if (!ids) return new Response("That part does not exist (the files may have changed). Reload the Backup page.", { status: 404 });
    const files = await prisma.storedFile.findMany({ where: { id: { in: ids } } });
    const body = json({ format: "smis-files-v1", exportedAt, part: n, of: parts.length, files });
    await audit(user.id, "BACKUP_DOWNLOAD", "Database", null, { part: "files", n, of: parts.length, files: files.length, bytes: body.length });
    return download(body, `smis-files-${stamp()}-part${n}of${parts.length}.json.gz`);
  }

  const skip = new Set(["Session", "PasswordResetToken"]);
  const data: Record<string, unknown[]> = {};
  for (const m of Prisma.dmmf.datamodel.models) {
    if (skip.has(m.name)) continue;
    const delegate = (prisma as any)[m.name.charAt(0).toLowerCase() + m.name.slice(1)];
    data[m.name] = m.name === "StoredFile" ? await delegate.findMany({ omit: { data: true } }) : await delegate.findMany();
  }
  const body = json({ format: "smis-export-v2", exportedAt, note: "Uploaded file contents are in the separate smis-files parts.", data });
  await audit(user.id, "BACKUP_DOWNLOAD", "Database", null, { part: "records", tables: Object.keys(data).length, bytes: body.length });
  return download(body, `smis-records-${stamp()}.json.gz`);
}
