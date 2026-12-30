# Implementation Roadmap

Work incrementally. Keep the live CRM running. Do not split live client databases without approval and a verified backup.

## Phase 0 — Audit and documentation

**Status:** complete. Architecture docs are in `docs/`. No application code or schema was changed in this phase.

Deliverables:

- Current architecture audit
- Completed / incomplete / missing list
- This roadmap, risks, and approval gates

No schema rewrite in Phase 0.

## Phase 1 — Master database and tenant authentication

**Status:** implemented (additive). Live CRM tables were not rewritten.

- Additive master-plane models
- Membership required; Super Admin CRM impersonation removed
- Users/sessions/memberships remain on the master connection

## Phase 2 — Super Admin client management

**Status:** implemented.

- `/platform` client create, invitation, suspend/activate
- Self-serve register preserved
- `/owner-rent` preserved

## Phase 3 — Tenant database manager

**Status:** implemented in compatibility mode. Live split is still gated.

- Connection test/save/rotate/disconnect
- Encrypted credentials
- Traffic stays on the shared DB until `status = connected`
- Activate refuses tenants that still have student/fee rows
- Dedicated DB failure returns 503 with no master fallback

## Phase 4 — Plans and modules

**Status:** implemented.

- Plan/module registry and mapping UI
- Backend `requireModule`
- Sidebar reads `/api/platform/entitlements`
- Existing tenants backfilled with all modules so live CRM is not locked out

## Phase 5 — Existing CRM on tenant databases

**Status:** routing is ready; live row migration is not done.

- CRM routes attach the tenant Prisma client
- Compatibility mode uses the shared DB when no dedicated connection is connected
- Courses, parents, and partial payments added

## Phase 6 — Integrations

**Status:** client SMTP and Gemini secret store implemented. WhatsApp/SMS still use existing tenant settings encryption path.

## Phase 7 — AI features

**Status:** implemented as approved tenant-scoped functions. Assistant rejects SQL.

## Phase 8 — Super Admin analytics

**Status:** overview, usage, integrations, invoices, support, audit, and settings read master records only.

## Phase 9 — Testing and production readiness

**Status:** isolation/auth/secret tests added. Production deploy and live DB split still need approval.

## After every phase

- Backend checks / tests
- Frontend build
- Regression check
- Docs update
- Report completed, pending, errors, changed files

## Current completed vs missing (from audit)

**Completed / working:** shared-DB CRM, auth, invites, plans/billing, reports CSV, Gemini analysis, owner vault, Super Admin `/platform`, module entitlements, tenant DB manager in compatibility mode, courses/parents/partial payments, seven AI features, isolation tests.

**Still gated:** live per-client database split and production deploy changes.

**Done after the readiness pass:** migration audit docs, verified local backup/restore drill, gated migration dry-run, connection-manager fail-closed/pooling/health, Super Admin tables/search/billing/settings, report Excel/PDF, student/staff plan limits, broader isolation tests.

**Remaining product gaps:** staff permission matrix depth, per-tenant Razorpay/Cashfree keys, object storage adapters, WhatsApp/SMS secrets still partly in tenant JSON, Gemini live responses (local AI is disabled), production inventory/backup.

## Dependencies and risks

| Item | Risk | Mitigation |
|---|---|---|
| Shared DB today | Cross-tenant bugs if a query forgets `tenantId` | Keep filters; add tests before split |
| Split without backup | Data loss | Approval + verified backup |
| Super Admin bypass | Operator can open tenant CRM | Phase 1 membership hardening |
| Secrets in tenant JSON | Credential exposure | Phase 6 secret store |
| AI SQL agent pattern | Unrestricted queries | Approved report functions only |
| Hardcoded plan ranks | UI/plan drift | Phase 4 mapping tables |
| Jobs on shared DB | Duplicate fees/tasks if retried badly | Unique constraints already help; add tenant job locks |

## Approval gates

Stop and ask before:

- Splitting live shared-database client records
- Dropping/rewriting Prisma models with live student or payment data
- Changing production `DATABASE_URL`
- Changing live Vercel/Linode deploy config
- Removing `/owner-rent` or other working operational features
