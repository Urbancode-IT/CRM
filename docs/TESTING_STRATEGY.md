# Testing Strategy

## Current state

The repository now has a Node test suite under `backend/tests`. Isolation is still proven mainly at the Prisma query layer on the shared database. HTTP spoof tests and dedicated-database isolation remain incomplete until a live split is approved.

## Principles

- Prefer real PostgreSQL test databases over mocked tenant ids
- Every tenant-data feature needs a cross-tenant denial test
- Do not claim a phase complete without running the relevant tests
- Keep existing CRM behaviour covered so incremental work does not silently break it

## Required suites

### Auth and tenancy

- Register, login, refresh, logout
- Invitation create/accept
- Membership required for CRM routes
- Spoofed `X-Tenant-Id` rejected
- Suspended tenant rejected
- Super Admin cannot use CRM APIs to dump another tenant’s students (target)

### Plans and entitlements

- Plan assignment / change
- Module assignment / override
- Disabled module returns 403 even if the UI is called directly
- Subscription expiry restricts features and does not delete data

### Tenant database manager (Phase 3+)

- Test connection success/failure
- Disconnect / reconnect
- Credential rotation
- Unavailable tenant DB returns 503
- No fallback to master DB

### CRM

- Student CRUD + archive
- Attendance mark + automark idempotency
- Payment generate / paid / overdue (and partial later)
- Recurring tasks

### Integrations

- SMTP test email
- Failed integration status stored without leaking secrets
- API responses never include raw passwords or keys

### AI

- Analysis uses only the current tenant’s student
- Assistant questions cannot select Tenant B data
- Model output is not executed as SQL
- Email draft is not sent without confirmation
- Document Q&A cannot open another tenant’s file
- AI routes are rate-limited

### Isolation (most important)

```
Tenant A session + Tenant B student id  => 404/403
Tenant A session + X-Tenant-Id: Tenant B => 403
After split: Tenant A DB user cannot connect to Tenant B database
```

Use two real databases (or two schemas only if the approved design says so; target is separate databases).

## Tooling (to add)

No test runner is configured yet. Add a Node test runner (for example Node’s built-in test runner or Jest) in the phase that introduces tests. Do not add Python test stacks from the AI catalog.

## Phase gates

| Phase | Minimum tests |
|---|---|
| 1 | Login, membership, tenant spoof |
| 2 | Client invite, RBAC |
| 3 | DB connect/fail, A cannot open B |
| 4 | Module denial |
| 5 | Student/attendance/payment/task on tenant DB |
| 6 | Integration secret non-exposure |
| 7 | AI tenant isolation |
| 9 | Full isolation + security + performance smoke |

## Manual checks until automation exists

- Login as seed admin and open Students, Attendance, Payments, Tasks
- Confirm `/owner-rent` still loads
- Confirm existing analysis button still returns stats when AI is disabled
