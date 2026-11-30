/** Uploaded files go into separate backup parts so each download stays under the hosting limit (~4.5 MB). */
export const FILE_PART_BYTES = 3_000_000;

/** Splits files (in a stable order) into parts of at most `max` bytes; a file bigger than `max` gets a part of its own. */
export function fileParts<T extends { id: string; bytes: number }>(files: T[], max = FILE_PART_BYTES): T[][] {
  const parts: T[][] = [];
  let cur: T[] = [], size = 0;
  for (const f of [...files].sort((a, b) => a.id.localeCompare(b.id))) {
    if (cur.length && size + f.bytes > max) { parts.push(cur); cur = []; size = 0; }
    cur.push(f); size += f.bytes;
  }
  if (cur.length) parts.push(cur);
  return parts;
}

export const fmtBytes = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);
