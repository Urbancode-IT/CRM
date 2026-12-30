# Backup and Restore

## Scope

These scripts back up the current shared PostgreSQL database. They do not migrate tenants and they do not change `DATABASE_URL`.

## Create a backup

```bash
cd backend
node scripts/backup-postgres.js
```

The script:

1. Runs `pg_dump -Fc`
2. Writes a new timestamped dump (never overwrites)
3. Writes an AES-256-GCM encrypted copy
4. Writes SHA-256 metadata
5. Leaves `restoreVerified: false` until a restore drill succeeds

Output directory: `backend/backups/` (gitignored).

## Verify restore

```bash
cd backend
node scripts/restore-postgres.js --drop-scratch
```

Restore always targets a scratch database. The live database name is refused.

Local drill on 2026-12-21:

- dump written (`114571` bytes)
- checksums matched
- encrypted file decrypted to the same dump
- scratch restore queried `"Tenant"` and returned `2`
- live database `tusion` was left untouched

A backup is successful only when:

- dump file exists and is non-empty
- checksums match
- encrypted file decrypts to the same dump
- scratch restore can query `"Tenant"`

## Retention

- Do not overwrite backups
- Do not delete backups from automation
- Operators may archive old dumps after a later verified backup exists
- Keep the pre-migration snapshot until the split is verified and cleanup is separately approved

## Integrity

Each backup has:

- dump SHA-256
- encrypted file SHA-256
- restore verification flag

## Rollback

See `MIGRATION_ROLLBACK_PLAN.md`. Restore drills use scratch databases only.
