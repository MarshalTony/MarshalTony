# Backup and recovery

> **Current state (2026-12-09):** the database is on Supabase's **free** plan (no restorable daily backups of its own). Two automatic nightly copies:
> 1. **Nightly email** (Vercel cron `/api/cron/backup-email`, 02:41 Uganda time): *Records* + *Uploaded files* (the same gzipped JSON as the
>    downloads) attached to an email to `BACKUP_EMAIL_TO`, else the school's sending address (`SMTP_USER`). At most one per 20 hours per address;
>    each attempt audited `BACKUP_EMAIL` (status, size, error). Settings → Backup shows the last one. Needs nothing beyond working email.
> 2. **Nightly GitHub copy** (`.github/workflows/backup.yml`, 03:17 Uganda time): `pg_dump` of schema `smis`, encrypted with AES-256
>    (`BACKUP_PASSPHRASE`), kept **90 days** as an Actions artifact. **Needs two repository secrets** (GitHub → repo → Settings →
>    Secrets and variables → Actions): `PROD_DATABASE_URL` = the Supabase **session pooler** address, port 5432 (same as `DIRECT_URL`
>    on Vercel; the direct `db.<ref>.supabase.co` host is IPv6-only and unreachable from GitHub), and `BACKUP_PASSPHRASE` = a long
>    passphrase the headteacher keeps offline. Until both are set the run fails with *Backup not set up yet*. The repository is
>    **public**, so artifacts are always encrypted before upload (the job refuses to upload a plain dump).
>
> The manual downloads on Settings → Backup still work (*Records* + *Uploaded files* in parts of ~3 MB, under Vercel's 4.5 MB limit).
>
> **Restore from the GitHub copy:** Actions → *Nightly database backup* → a green run → Artifacts → download, unzip, then
> `TARGET_DATABASE_URL='postgresql://…' scripts/restore.sh smis-<stamp>.dump.gpg` (asks for the passphrase, checks the SHA-256,
> asks you to type RESTORE). Round trip verified locally 2026-12-09 (row counts identical; a wrong passphrase is refused).
> There is no restore tool for the JSON (email / download) copies yet — they are for reference and a last resort.

## What is backed up, and how

| Layer | How | Retention | Restores |
|---|---|---|---|
| 1. Provider snapshots + point-in-time recovery (Neon / Supabase) | Automatic | 7–30 days (plan dependent) | Any moment in the window; fastest recovery |
| 2. Nightly logical backup | `.github/workflows/backup.yml` runs `scripts/backup.sh`: `pg_dump` (custom format), integrity check with `pg_restore --list`, SHA-256 checksum, GPG encryption, AES-256 with `BACKUP_PASSPHRASE`, kept 90 days as a GitHub Actions artifact (optional extra copy to S3/R2) | 90 days | Any day; independent of the database provider |
| 3. Nightly email | `/api/cron/backup-email`: records + files JSON to the school mailbox | As long as the mailbox keeps them | Reference / last resort |
| 4. Ad-hoc data export | *Settings → Backup*: *Records* + *Uploaded files* parts (gzipped JSON, audited `BACKUP_DOWNLOAD`) | Kept by the school offline | Reference / migration |
| Files (photos, logo, documents) | R2 bucket with object versioning enabled | 30 days of versions | Restore an object version in the R2 console |

The backup files contain personal data: keep them encrypted, never forward the backup emails outside the school, and restrict the passphrase to the Headteacher and the system administrator (store it offline, e.g. on an encrypted USB in the school safe).

## Restore procedure

**Always restore into staging first.**

1. Download the backup artifact (it holds the `.dump.gpg` and its `.sha256`) from GitHub Actions.
2. Restore into a fresh staging database:
   ```bash
   TARGET_DATABASE_URL='postgresql://…staging…' scripts/restore.sh smis-20261118T001700Z.dump.gpg
   ```
   (verifies the checksum, decrypts, asks you to type RESTORE, then runs `pg_restore --clean`.)
3. Check on staging: sign in, open a few students, fee balances, latest exam results; compare student and payment counts with expectations.
4. **Production restore** needs written approval from the Headteacher. Put the app in maintenance (Vercel → pause the production deployment or point the domain to a maintenance page), restore with the production `TARGET_DATABASE_URL`, re-run `npx prisma migrate deploy`, smoke-test, re-open.
5. Record the incident: date, cause, backup used, data lost (time since the backup), who approved.

For recovery to a specific minute, use the provider's point-in-time restore (creates a new branch/database), verify it, then switch `DATABASE_URL`.

## Verified

`scripts/acceptance.sh` performs a real backup and restore into a new database and compares row counts of 10 key tables, the total fee balance, and confirms the 7 immutability triggers survive the restore. Latest result: see `ACCEPTANCE_REPORT.md` (§18, PASS).

## Routine

| When | Who | Task |
|---|---|---|
| Daily | automatic | nightly backup job — check the GitHub Actions run is green weekly |
| Monthly | system administrator | restore last night's backup into staging and record the result |
| Termly | Headteacher | review who holds admin, bursar and DOS access; deactivate leavers |
| Yearly | administrator | rotate database and storage credentials; confirm PAYE/NSSF rates |


## Database pausing (free Supabase plan)

A free Supabase project is paused after about a week without activity. A daily Vercel cron job (`vercel.json` → `/api/keepalive`, 06:17 Uganda time) reads the database once a day so this does not happen during holidays. Check it in Vercel → project → Settings → Cron Jobs (last run, logs). If the project is paused anyway: sign in at supabase.com → project **bishop-ogez-smis** → **Restore project** (a few minutes; no data is lost; possible for about 90 days). Upgrading to Supabase Pro removes pausing altogether and adds daily backups.
