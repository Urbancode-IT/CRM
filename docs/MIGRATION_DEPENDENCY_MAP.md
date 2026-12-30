# Migration Dependency Map

Copy tenant business rows in this order so foreign keys remain valid. Preserve original IDs and timestamps.

## Control row required on the tenant database

The current Prisma schema still includes `Tenant` because CRM models relate to it. A dedicated tenant database therefore needs the tenant identity row, not UrbanCode billing catalogs.

Copy first:

1. `Tenant` (id, name, slug, branding, settings, status)

Do **not** copy to the tenant database:

- `User`, `Session`, `OtpChallenge`, `PlatformAdmin`
- `Plan`, `PlanModule`, `PlatformModule`, `Coupon`
- `SecretReference`, `DatabaseConnectionMetadata`
- Platform invoices stay on master (`Invoice` for SaaS billing)

Membership and users stay on the master database. Tenant CRM `Instructor.userId` / `Student.deletedById` / `Record.createdById` are optional user ids; keep the raw ids even if the `User` table is absent on the tenant DB, or copy a stub only if a later schema split requires it.

## Tenant business order

1. `Instructor` (needed before batches)
2. `Batch` (depends on instructor)
3. `Course`
4. `Student` (depends on batch)
5. `Parent`
6. `ParentStudent` (depends on parent + student)
7. `Attendance` (depends on student)
8. `InstructorAttendance` (depends on instructor)
9. `Payment` (depends on student)
10. `Task` (optional student)
11. `CustomModule`
12. `CustomField` (depends on module)
13. `Record` (depends on module)
14. `Form`
15. `Workflow`
16. `Module` (tenant UI layout)
17. `TenantDocument` + files under `backend/uploads/{tenantId}`

## Tenant-scoped control data that stays on master

These rows are UrbanCode operations data and must not be treated as CRM:

- `Subscription`, SaaS `Invoice`, `TenantModule`, `Integration`, `UsageRecord`, `SupportTicket`, platform `AuditLog`

Tenant audit of CRM actions can later be dual-written; do not move master audit during the first split.

## File references

- `TenantDocument.storagePath` must be copied with the files.
- Generated PDFs are not stored as rows; regenerate if needed.
- Do not rewrite paths until copy verification succeeds.

## Shared constraints to preserve

- `Attendance @@unique([tenantId, studentId, date])`
- `Payment @@unique([tenantId, studentId, month, year])`
- `InstructorAttendance @@unique([tenantId, instructorId, date])`
- Original cuid IDs

## Cutover condition

Traffic may switch only after:

1. Verified encrypted backup
2. Count match for every table above
3. Foreign-key check
4. Application smoke test against the dedicated DB
5. Explicit approval
