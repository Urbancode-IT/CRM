# Migration Testing Plan

Do not mark a tenant migrated because a connection test succeeded.

## Pre-migration

- Privacy-safe inventory counts
- Encrypted backup file exists and checksum matches
- Restore drill on a scratch database succeeds
- Destination connection test succeeds
- Dry-run export lists expected tables and counts

## Data verification

For the selected tenant, compare source vs destination counts:

- students, parents, parent-student links
- courses, batches, staff
- attendance, instructor attendance
- payments, tasks
- custom modules, fields, records, forms, workflows
- documents and files

Also verify:

- original IDs preserved
- timestamps preserved
- payment ↔ student links
- parent ↔ student links
- attendance ↔ student/batch links
- unique constraints still hold
- no rows from another tenant were copied

## Application verification

On a staging API using the destination DB:

- owner login and membership
- student list/search
- attendance mark
- payment partial pay
- parent portal lookup
- reports export
- AI functions remain tenant-scoped
- Super Admin still cannot dump student/fee rows

## Isolation verification

- Tenant A token + Tenant B id returns 403/404
- Dedicated DB outage returns 503, not shared fallback
- Super Admin platform APIs return control-plane data only

## Rollback drill

- Abort before cutover and confirm shared CRM still works
- After a staging cutover with no destination writes, return traffic and confirm shared counts

## Exit criteria

A tenant is migrated only when counts match, app smoke tests pass, isolation tests pass, and rollback has been rehearsed. Production cleanup of shared rows is a later approval.
