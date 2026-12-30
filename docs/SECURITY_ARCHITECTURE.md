# Security Architecture

## Already in place

- bcrypt password hashing
- JWT access/refresh in httpOnly cookies
- Session records and revoke
- MFA (TOTP) and login OTP
- Google sign-in
- CSRF double-submit on cookie sessions
- Helmet, CORS allow-list, XSS sanitise, rate limits
- Membership check when a tenant id is present
- Suspended tenant blocked for non–super-admin users
- Subscription middleware on core CRM routes
- Role checks on selected write routes
- Audit helper for some actions
- Prisma parameterized queries

## Gaps against the SaaS target

| Risk | Current behaviour | Target |
|---|---|---|
| Shared database | All tenants in one PostgreSQL DB | Separate tenant DBs after approved split |
| Super Admin CRM bypass | `isSuperAdmin` can enter a tenant without membership and is treated as `owner` | Super Admin uses control plane only; no unrestricted CRM record access |
| Browser tenant hint | `X-Tenant-Id` accepted after membership check | Keep membership proof; never skip it |
| Module entitlement | Core modules not gated by plan | Backend `requireModule` |
| Secrets | SMTP/Gemini in env; WhatsApp/SMS tokens in `Tenant.settings` JSON | Encrypted `SecretReference`; master stores references only |
| Integration responses | Messaging UI returns token **hints** | Hints ok; never return full secrets |
| Tenant DB failure | N/A (one DB) | Fail closed; no master fallback |
| AI | Platform Gemini key; prompt includes student name/notes | Tenant-scoped services, PII minimisation, AI rate limit |
| Tests | None | Isolation tests with real DBs |
| Jobs | Shared DB scans all tenants | Per-tenant jobs with locks/idempotency |

## Request security chain (target)

```
authenticate
  -> resolve membership from server session
  -> tenant status
  -> subscription status
  -> module entitlement
  -> role permission
  -> tenant database connection
  -> handler
```

A client-supplied tenant id is never sufficient.

## Super Admin

UrbanCode operators authenticate as platform admins.

They may see:

- Client identity, plan, subscription, usage, integration/DB health, invoices, tickets, audit

They must not receive unrestricted:

- Student records
- Parent records
- Attendance
- Fee payments
- Tasks
- Private documents

`/owner-rent` remains an existing operational page. Do not remove it. Future Super Admin should still follow the control-plane data rule.

## Secrets

- Encrypt with a dedicated server key (`SECRETS_ENCRYPTION_KEY` or KMS later)
- Store ciphertext + key version
- Decrypt only in the integration/runtime process
- Rotate without exposing old values
- Do not log secrets or connection strings
- Do not put credentials in frontend bundles

## AI security

- Auth + tenant + module + AI rate limit
- Approved functions only
- No model-generated SQL
- No cross-tenant context
- Confirm before send/write
- Document Q&A files are tenant-scoped and permission-checked

## Tenant isolation proof

Required automated tests:

1. User from Tenant A cannot read Tenant B student/attendance/payment/task by id
2. Spoofed `X-Tenant-Id` without membership is rejected
3. After the split, Tenant A DB credentials cannot query Tenant B database
4. Super Admin CRM endpoints do not dump another tenant’s business rows

Until tests exist, isolation is **not** proven.

## Other controls

- Validate and sanitise inputs
- Secure payment webhooks with provider signatures
- Authorise file download by tenant membership
- Backups before any destructive migration
- Production `DATABASE_URL` and deploy config change only with approval
