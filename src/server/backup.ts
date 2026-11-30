import "server-only";
import { prisma } from "@/lib/db";
import { fileParts } from "@/lib/backup";

/** Uploaded files stored in the database, split into download parts (see FILE_PART_BYTES). */
export async function backupFileParts() {
  const rows = await prisma.$queryRaw<{ id: string; bytes: number }[]>`
    SELECT id, COALESCE(octet_length(data), 0)::int AS bytes FROM "StoredFile" WHERE data IS NOT NULL`;
  return fileParts(rows);
}
