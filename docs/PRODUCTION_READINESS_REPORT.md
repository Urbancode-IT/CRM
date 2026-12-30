# Production Readiness Report

**Date:** 2026-12-21  
**Product:** Tusion / UrbanCode  
**Verdict:** not production-ready as an isolated multi-tenant SaaS. The CRM works. Independent client databases are not live.

## What is working

- React CRM and `/owner-rent`
- PostgreSQL + Prisma, JWT cookies, MFA, OTP, Google sign-in
- Students, parents, courses, batches, staff, attendance, fees, partial payments, tasks, reports CSV, parent portal
- Super Admin `/platform` with real control-plane APIs
- Membership checks, module entitlements, subscription 402
- Encrypted DB/SMTP/Gemini secret storage
- Seven AI features behind approved tenant functions
- Compatibility database manager: save/test without switching traffic
- Super Admin login lands on `/platform`

## What is not complete

| Area | Status |
|---|---|
| Independent client databases | Not live. CRM rows share one PostgreSQL database |
| Live data migration | Blocked pending backup + approval |
| Backup/restore | Scripts added in this pass; success only after file + restore verification |
| Super Admin UI | APIs exist; several pages were JSON dumps and are being replaced with tables |
| Onboarding pipeline | Invite exists; status checklist was incomplete |
| Plan limits | users/modules/records/forms/workflows/batches enforced; students/staff/branches were not |
| Excel/PDF reports | CSV existed; Excel/PDF report export was missing |
| Tenant payment/storage adapters | SaaS Razorpay/Cashfree are platform env keys |
| Gemini production test | Local `AI_ENABLED=false` and no Gemini key |
| Isolation tests | Students covered; parents/courses/attendance/payments/tasks/documents needed HTTP-level coverage |
| Prisma migrations | Init SQL lags current schema |

## Local inventory (counts only)

See `TENANT_DATA_INVENTORY.md`. Two tenants. Nine students and ten payments, all on `tutor-manager`. No dedicated DB metadata.

## Approval gates still closed

- Production client data migration
- Shared database split
- Deleting old tenant records
- Dropping live Prisma models
- Changing production `DATABASE_URL`
- Changing production deploy config

## Safe work completed after this report

- Phase 1 audit documents and privacy-safe inventory
- Local encrypted backup plus scratch restore verification
- Connection manager fail-closed, pooling, idle eviction, health probe
- Gated tenant migration dry-run (no execute, no traffic switch)
- Super Admin tables, search, client detail, billing, settings, confirmations
- Student/staff plan limits, subscription grace, Excel/PDF reports
- Isolation tests for parents, courses, attendance, payments, tasks, documents
- Gemini remains untested live because local `AI_ENABLED` is false and no key is configured

None of that is a live split.
