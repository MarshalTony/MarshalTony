#!/usr/bin/env bash
# Logical backup of the SMIS database.
#   DATABASE_URL=... scripts/backup.sh [output-dir]
# Optional: BACKUP_SCHEMA=smis           only that schema (the live database keeps the system in schema "smis")
# Encryption (recommended: backups contain personal data), one of:
#   BACKUP_PASSPHRASE=...                AES-256 with a passphrase (decrypt: gpg --decrypt file.dump.gpg > file.dump)
#   BACKUP_GPG_RECIPIENT=key-id          to a public key already imported into gpg
# Optional off-site copy:  BACKUP_S3_URI=s3://bucket/path  (needs the aws CLI; works with R2/B2 via AWS_ENDPOINT_URL)
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL}"
OUT_DIR="${1:-backups}"
mkdir -p "$OUT_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$OUT_DIR/smis-$STAMP.dump"
# Prisma's own parameters (?schema=, pgbouncer, connection_limit) are not understood by libpq
URL="$(echo "$DATABASE_URL" | sed -E 's/[?&](schema|pgbouncer|connection_limit)=[^&]*//g; s/^([^?]*)&/\1?/')"
SCHEMA_ARGS=()
[[ -n "${BACKUP_SCHEMA:-}" ]] && SCHEMA_ARGS=(--schema="$BACKUP_SCHEMA")
pg_dump --format=custom --no-owner --no-privileges --compress=9 "${SCHEMA_ARGS[@]}" --file "$FILE" "$URL"
pg_restore --list "$FILE" > /dev/null   # verify the archive is readable
TABLES="$(pg_restore --list "$FILE" | grep -c ' TABLE DATA ' || true)"
(cd "$OUT_DIR" && sha256sum "$(basename "$FILE")" > "$(basename "$FILE").sha256")
if [[ -n "${BACKUP_PASSPHRASE:-}" ]]; then
  printf '%s' "$BACKUP_PASSPHRASE" | gpg --batch --yes --pinentry-mode loopback --passphrase-fd 0 --symmetric --cipher-algo AES256 --output "$FILE.gpg" "$FILE" && rm -f "$FILE"
  FILE="$FILE.gpg"
elif [[ -n "${BACKUP_GPG_RECIPIENT:-}" ]]; then
  gpg --batch --yes --encrypt --recipient "$BACKUP_GPG_RECIPIENT" --output "$FILE.gpg" "$FILE" && rm -f "$FILE"
  FILE="$FILE.gpg"
fi
if [[ -n "${BACKUP_S3_URI:-}" ]]; then
  aws s3 cp "$FILE" "$BACKUP_S3_URI/" && aws s3 cp "${FILE%.gpg}.sha256" "$BACKUP_S3_URI/" || { echo "Upload failed" >&2; exit 1; }
fi
# Keep the last 30 local backups
ls -1t "$OUT_DIR"/smis-*.dump* 2>/dev/null | grep -v sha256 | tail -n +31 | xargs -r rm -f
echo "Backup written: $FILE ($TABLES tables, $(du -h "$FILE" | cut -f1))"
