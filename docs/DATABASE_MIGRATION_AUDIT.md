# Database Migration Audit

**Phase:** 1  
**Mode:** read-only  
**Generated:** 2026-12-21  
**Live split:** not performed

This audit inspects the current Tusion Prisma schema, access patterns, and local inventory. It does **not** claim that independent client databases are in use.

## Current database

One PostgreSQL database (`DATABASE_URL`) holds both:

- UrbanCode control-plane tables
- Client CRM business tables, isolated today only by `tenantId`

Compatibility routing exists in `backend/src/integrations/database/databaseManager.js`. Dedicated traffic is used only when `DatabaseConnectionMetadata.status === 'connected'` and a secret is present. No client currently has a dedicated connection row.

## Schema inventory

Source: `backend/prisma/schema.prisma` (38 models).

| Class | Models |
|---|---|
| Control plane | `User`, `PlatformAdmin`, `Tenant`, `Session`, `OtpChallenge`, `Plan`, `Coupon`, `PlatformModule`, `PlanModule`, `SecretReference`, `PlatformSetting` |
| Tenant-scoped control | `Membership`, `Subscription`, `Invoice`, `AuditLog`, `TenantOwner`, `TenantModule`, `DatabaseConnectionMetadata`, `Integration`, `UsageRecord`, `SupportTicket` |
| Tenant business | `Student`, `Parent`, `ParentStudent`, `Course`, `Batch`, `Instructor`, `Attendance`, `InstructorAttendance`, `Payment`, `Task`, `CustomModule`, `CustomField`, `Record`, `Form`, `Workflow`, `Module`, `TenantDocument` |

## Isolation gaps found

| Item | Finding | Risk |
|---|---|---|
| Shared CRM | Student, parent, attendance, fee, task rows still live on the shared DB | Target isolation not met |
| `ParentStudent` | No `tenantId`; `studentId` has no Prisma `Student` relation | Join depends on application queries |
| `TenantDocument` | `tenantId` present; no `Tenant` relation | Application-only isolation |
| `SecretReference` | No `tenantId`; linked from connection/integration rows | Must never be listed by secret id alone |
| `Form.publicToken` | Globally unique | Token lookup must stay exact-match |
| `getPrisma()` | Falls back to master if ALS tenant context is missing | CRM handlers must attach tenant DB |
| Jobs / public lookup | Dedicated tenant failures currently skip that tenant | After cutover this must fail visibly |
| Migrations | One init SQL; later models exist in schema after `db push` / runtime | Need a reviewed additive migration before production split |

## Access patterns

- CRM routes use `crmGuards()` → membership, tenant status, subscription, module entitlement, then `attachTenantDatabase`.
- Super Admin `/api/platform/*` uses `masterPrisma` and does not return student/fee rows.
- Tenant is taken from `X-Tenant-Id` / JWT / `activeTenantId`, then membership is required. Browser tenant IDs are not trusted without membership.
- Database passwords are stored in `SecretReference.ciphertext` (AES-256-GCM). APIs return `hasSecret`, not the password.
- Saving a database connection sets `configured` and leaves CRM traffic on the shared DB.
- Activate requires `confirmCutover` and refuses tenants that still have student or fee rows.

## File storage

- `TenantDocument.storagePath` under `backend/uploads/{tenantId}`
- `User.avatarUrl`, tenant branding `logoUrl`
- Generated PDFs for receipts, certificates, ID cards, payroll

## Secrets

- Tenant DB password, SMTP, and Gemini keys: encrypted secret store
- WhatsApp/SMS: still partly in tenant settings JSON
- `SECRETS_ENCRYPTION_KEY` falls back to `JWT_SECRET` when unset
- Local inspect: `SECRETS_ENCRYPTION_KEY` is currently unset

## What this phase did not do

- No production writes
- No table drops
- No `DATABASE_URL` change
- No tenant data export containing personal records

See also:

- `TENANT_DATA_INVENTORY.md`
- `MIGRATION_DEPENDENCY_MAP.md`
- `MIGRATION_EXECUTION_PLAN.md`
- `MIGRATION_ROLLBACK_PLAN.md`
- `MIGRATION_TESTING_PLAN.md`
