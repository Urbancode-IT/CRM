# Tenant Database Architecture

## Target

Each client owns a PostgreSQL database for CRM business data.

Examples:

- UrbanCode demo centre → `tusion_tenant_<id>`
- ABC Tuition → separate database
- XYZ Academy → separate database

## Tenant Database Connection Manager (Phase 3)

Responsibilities:

- Resolve tenant from authenticated membership
- Load connection metadata from the master DB
- Decrypt the secret reference in memory
- Return a pooled Prisma/pg client for that tenant
- Cache pools with idle eviction
- Test host, port, database, user, SSL, and privileges
- Rotate credentials
- Disconnect and dispose pools
- Fail closed if the tenant DB is unavailable

Never:

- Trust a client-supplied tenant ID without membership
- Put connection strings in API responses, frontend state, or logs
- Fall back to the master database
- Reuse one global business-data connection for every tenant

## Current interim mode

Until the approved split, CRM tables still live in the shared PostgreSQL database and remain filtered by `tenantId`. The connection manager is not yet switching live traffic.

Implemented manager behaviour:

- `configured` / missing metadata → shared compatibility DB
- `connected` → tenant Prisma client with pool limits and idle eviction
- `error` or failed ping → 503, no master fallback
- tenant URL may not reuse the master database name
- passwords stay encrypted and are omitted from API responses

## Tenant schema (business data)

Preserve current CRM models:

- Student, Batch, Instructor, Attendance, InstructorAttendance
- Payment, Task
- CustomModule, CustomField, Record, Form, Workflow
- Recycle-bin / soft-delete fields already used by students

Add later, without deleting working tables:

- Course
- Parent (staff CRM; portal already exists)
- Partial payment fields
- Tenant-scoped document storage for AI Q&A

## Isolation tests

Required proof:

- Tenant A credentials/session cannot read Tenant B students, attendance, payments, or tasks
- Spoofed `X-Tenant-Id` is rejected without membership
- After the split, Tenant A connection cannot query Tenant B database

## Least privilege

Each tenant database user should have rights only on that database. UrbanCode master credentials must not be reused as client CRM credentials.
