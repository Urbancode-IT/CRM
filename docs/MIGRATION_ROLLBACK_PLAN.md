# Migration Rollback Plan

Shared-database rows are the rollback source until a later, separately approved cleanup.

## Principles

- Never delete shared tenant rows during migration.
- Never drop shared tables.
- Rollback is a traffic and status change, not a data reconstruction from the destination, unless the destination became the write source.

## Before cutover

If export/import fails:

1. Leave `DatabaseConnectionMetadata.status` as `configured` or `disconnected`.
2. Keep CRM on the shared database.
3. Drop or ignore the incomplete destination database.
4. Restore destination from scratch if a retry is needed.
5. Shared data is unchanged.

## After cutover, before destination writes

1. Set tenant DB status away from `connected` only with approval.
2. Because shared rows were not deleted, CRM can return to shared compatibility mode.
3. Re-test students, attendance, and payments on shared data.

## After cutover and destination writes

Shared rows are stale. Rollback then requires:

1. Maintenance window
2. Export destination rows back, or restore the pre-cutover backup to a recovery database
3. Count verification
4. Approval before any `DATABASE_URL` or traffic change

This path is why destination writes must not start until cutover verification is accepted.

## Backup restore

Use `docs/BACKUP_AND_RESTORE.md`. Restore to a scratch database first. Do not overwrite the live database during a drill.

## What rollback does not do

- It does not drop production tables
- It does not rotate production secrets by itself
- It does not delete backups
