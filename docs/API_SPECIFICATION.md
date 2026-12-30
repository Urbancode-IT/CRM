# API Specification

Base path: `/api`  
Auth: httpOnly access/refresh cookies. Browser may send `X-Tenant-Id` as a hint; membership is checked server-side.  
CSRF: `tusion_csrf` cookie + `X-CSRF-Token` on mutating requests.

This document lists **live** endpoints first, then **target** Super Admin / AI endpoints that are not built yet.

## Live endpoints

### Health

- `GET /api/health`

### Auth / account

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/refresh`
- `POST /api/auth/mfa/verify`
- `POST /api/auth/otp/request`
- `POST /api/auth/otp/verify`
- `GET /api/auth/google/config`
- `POST /api/auth/google`
- `POST /api/auth/password/forgot`
- `POST /api/auth/password/reset`
- `GET /api/auth/invites/:token`
- `POST /api/auth/invites/accept`
- `GET /api/auth/me`
- `PUT /api/auth/profile`
- `PUT /api/auth/password`
- `POST /api/auth/mfa/setup`
- `PUT /api/auth/mfa`
- `PUT /api/auth/settings`
- `GET|DELETE /api/auth/sessions`
- `DELETE /api/auth/sessions/:id`
- `GET /api/auth/members`
- `POST /api/auth/members/invite`
- `PATCH|DELETE /api/auth/members/:id`
- `GET /api/auth/privacy/export`
- `GET /api/auth/compliance`
- `PUT /api/auth/onboarding`
- `PUT /api/auth/feature-intro`
- `PUT /api/auth/tenant`

### CRM

- `GET|POST /api/students`
- `POST /api/students/import`
- `GET /api/students/:id`
- `PUT|DELETE /api/students/:id`
- `GET /api/students/:id/family`
- `GET /api/students/:id/certificate`
- `GET /api/students/:id/id-card`
- `GET|POST /api/batches`
- `GET /api/batches/timetable`
- `PATCH|DELETE /api/batches/:id`
- `GET|POST /api/instructors`
- `GET|PUT|DELETE /api/instructors/:id`
- `GET /api/instructors/attendance`
- `POST /api/instructors/attendance/mark-bulk`
- `GET /api/attendance`
- `POST /api/attendance/mark`
- `POST /api/attendance/mark-bulk`
- `POST /api/attendance/quick-present`
- `GET /api/attendance/report/monthly`
- `GET /api/attendance/check-in-qr`
- `DELETE /api/attendance/:id`
- `GET|POST /api/payments`
- `PATCH /api/payments/:id/mark-paid`
- `GET /api/payments/:id/receipt`
- `PUT|DELETE /api/payments/:id`
- bulk mark/remind, fee-collection, family dues, pay-link
- `GET|POST /api/tasks`
- `POST /api/tasks/batch`
- `PUT|DELETE /api/tasks/:id`
- `GET /api/dashboard`
- `GET /api/analysis/:id` — existing student progress analysis
- `GET /api/reports/overview|fees|attendance|students`

### Workspace extras (preserve)

- `/api/modules`
- `/api/custom-modules`
- `/api/forms`, `/api/public/forms`
- `/api/workflows`
- `/api/messages`
- `/api/parent`
- `/api/recycle-bin`
- `/api/centre-desk`
- `/api/ops`
- `/api/system-settings`
- `/api/public/attendance`, `/api/public/trials`, `/api/public/consent`

### Billing

- `GET /api/billing/providers`
- `GET /api/billing/plans`
- `GET /api/billing/subscription`
- `POST /api/billing/coupon`
- `POST /api/billing/checkout`
- `POST /api/billing/confirm`
- `POST /api/billing/cancel`

### Current platform admin

- `GET /api/admin/overview|stats|tenants|audit-logs` (`isSuperAdmin`)
- `PATCH /api/admin/tenants/:id`
- `/api/owner-vault/*` — existing operational vault; keep
- `/api/cron/*` — cron secret

## Control plane endpoints (implemented)

### Super Admin control plane

Prefix suggestion: `/api/platform` (separate from tenant CRM).

- Overview stats from master records only
- Clients CRUD, activate/suspend/deactivate
- Owner invitation
- Plans CRUD
- Modules CRUD
- Plan-module mapping
- Tenant module overrides
- Subscriptions, invoices, platform payments
- Usage
- Integrations status
- Database connection test/status (no secrets)
- Support tickets
- Audit logs
- Platform settings

Super Admin APIs must not return student, parent, attendance, payment, or task rows.

### Tenant database setup

- `POST /api/platform/clients/:id/database/test`
- `PUT /api/platform/clients/:id/database`
- `POST /api/platform/clients/:id/database/disconnect`
- `POST /api/platform/clients/:id/database/rotate`

Never return passwords or connection strings.

### AI (Phase 7)

Keep `GET /api/analysis/:id` working. Add tenant-scoped, rate-limited routes such as:

- `POST /api/ai/students/:id/analysis`
- `GET /api/ai/attendance-risk`
- `GET /api/ai/fee-insights`
- `POST /api/ai/assistant`
- `POST /api/ai/reports`
- `POST /api/ai/email-drafts` then confirm-send
- `POST /api/ai/documents` and `POST /api/ai/documents/:id/ask`

CRM assistant maps questions to approved report functions. It does not accept or run SQL.

## Error conventions

- `401` unauthenticated
- `402` subscription inactive / plan limit
- `403` membership, role, tenant suspended, or module denied
- `404` not found in **this** tenant
- `503` tenant database unavailable (after Phase 3; no master fallback)
