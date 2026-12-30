# Database Architecture

## Conflict found in the repository

| Source | Claim |
|---|---|
| Old README | MongoDB + Mongoose |
| `backend/package.json` | PostgreSQL + Prisma 6.19.3 |
| `backend/src/config/db.js` | Single Prisma client from `DATABASE_URL` |
| `backend/prisma/schema.prisma` | Tenants and CRM business tables together |
| Deploy scripts | PostgreSQL |

**Decision:** PostgreSQL + Prisma only. Do not add MongoDB or Mongoose.

## Current database

One PostgreSQL database holds:

- Control-plane-like tables: `User`, `Tenant`, `Membership`, `Plan`, `Subscription`, `Invoice`, `Coupon`, `AuditLog`
- Client business tables: `Student`, `Batch`, `Instructor`, `Attendance`, `Payment`, `Task`, custom modules, forms, workflows, records

This is acceptable as the current working system. It is not the target SaaS isolation model.

## Target databases

### Master database (UrbanCode)

Stores SaaS management data only. See `MASTER_DATABASE_ERD.md`.

Must not store student, parent, attendance, fee, task, or private document records.

### Tenant databases

Each client gets a dedicated PostgreSQL database for CRM business data. See `TENANT_DATABASE_ARCHITECTURE.md`.

## Connection rules

- One Prisma client / pool per configured tenant database
- Master client is used only for control-plane queries
- Tenant CRM queries must not use the master client after the split
- Failed tenant connection returns an error; no fallback to master

## Migration policy

Allowed now:

- Additive tables and indexes
- Non-destructive backfills of registry/mapping rows

Requires explicit approval and verified backup:

- Moving live student/payment rows into separate databases
- Dropping or rewriting Prisma models that hold live CRM data
- Changing production `DATABASE_URL`

## Current vs target naming

Existing `Module` rows are tenant sidebar/nav records. The SaaS registry uses a new `PlatformModule` table so current CRM navigation is preserved.
