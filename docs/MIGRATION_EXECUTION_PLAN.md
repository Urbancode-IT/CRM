# Migration Execution Plan

Live production data must not be migrated until UrbanCode gives explicit approval after a verified backup.

## Current gate

- Shared database remains the source of truth.
- Saving client DB credentials does not switch traffic.
- Activate is refused while shared student or fee rows exist.
- Scripts in `backend/scripts/tenant-migration/` default to dry-run.

## Stages for one approved test tenant

1. Select one non-production or explicitly approved test tenant.
2. Take an encrypted full backup and restore-verify it on a scratch database.
3. Create an isolated destination PostgreSQL database and least-privilege user.
4. Apply the Prisma schema to the destination (`prisma db push` or reviewed migrate).
5. Dry-run export of tenant-specific source rows (IDs preserved, no shared truncate).
6. Import in `MIGRATION_DEPENDENCY_MAP.md` order.
7. Copy `backend/uploads/{tenantId}` if documents exist.
8. Verify counts, foreign keys, indexes, and sequences.
9. Point a staging API at the destination and smoke-test CRM.
10. Test rollback: leave shared rows untouched; switch traffic flag back only with approval.
11. Production cutover only in a documented maintenance window.

## Production cutover strategy (when approved)

1. Announce maintenance window.
2. Put the tenant in read-only / suspended writes.
3. Final incremental export of rows changed after the rehearsal copy.
4. Re-verify counts.
5. Set connection status to `connected`.
6. Watch CRM for one business day.
7. Keep shared rows recoverable. Do not delete old tenant data.

## Forbidden without separate approval

- Truncating the shared database
- Dropping tables
- Deleting old tenant rows after copy
- Changing production `DATABASE_URL`
- Running `backend/scripts/tenant-migration/run.js` with `--execute` against production

## Command shape

```bash
# Dry-run only (default)
node backend/scripts/tenant-migration/run.js --tenant-slug tutor-manager

# Execute is refused unless all gates are set
# TENANT_MIGRATION_APPROVED=yes
# TENANT_MIGRATION_BACKUP_VERIFIED=yes
# --execute --confirm-cutover
```
