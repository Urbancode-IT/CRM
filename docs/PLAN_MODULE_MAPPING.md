# Plan–Module Mapping

## Current behaviour

Plans, `PlatformModule`, `PlanModule`, and `TenantModule` now exist in PostgreSQL. Super Admin can edit plan–module maps at `/platform/plans`. CRM routes enforce `requireModule`. The sidebar reads `/api/platform/entitlements`.

Existing workspaces were backfilled with all modules so the live CRM is not locked out. New trial workspaces receive the trial plan module set.

Current seeded plans:

| Code | Name | Monthly | Yearly | Role today |
|---|---|---|---|---|
| `trial` | Free Trial | 0 | 0 | Default on register, 14 days |
| `basic` | Basic | 499 | 4990 | Paid |
| `standard` | Standard | 999 | 9990 | Paid |
| `premium` | Premium | 1999 | 19990 | Paid (target name: Advanced) |

Limits today are `users`, `modules`, `records`, `workflows`, `forms`, `batches`. Target limits also include students, staff, branches, and storage.

## Target mapping model

```
Plan 1---* PlanModule *---1 PlatformModule
Tenant 1---1 Subscription *---1 Plan
Tenant 1---* TenantModule *---1 PlatformModule
```

Rules:

- Selecting a plan copies `PlanModule` rows into `TenantModule` with `source = plan`
- Super Admin may add/remove `TenantModule` overrides (`source = override`)
- Custom plans store the chosen module set on the tenant, not in React code
- Changing a plan remaps tenant modules; it does not delete CRM business data
- Backend `requireModule(key)` reads effective `TenantModule` + subscription status

## Initial mapping (seed only; Super Admin can change later)

| Module | Basic | Standard | Advanced | Custom |
|---|---|---|---|---|
| dashboard | yes | yes | yes | selected |
| students | yes | yes | yes | selected |
| courses | yes | yes | yes | selected |
| attendance | yes | yes | yes | selected |
| parents | no | yes | yes | selected |
| parent_portal | optional | yes | yes | selected |
| batches | no | yes | yes | selected |
| staff | no | yes | yes | selected |
| payments | no | yes | yes | selected |
| tasks | no | yes | yes | selected |
| email_automation | no | yes | yes | selected |
| reports | no | no | yes | selected |
| ai_analysis | no | no | yes | selected |
| ai_assistant | no | no | yes | selected |
| multi_branch | no | no | yes | selected |
| forms / workflows / custom_modules / messages / recycle_bin | preserve for existing tenants | preserve | preserve | selected |

Existing extras stay available to current workspaces until Super Admin remaps them. Do not lock live clients out during Phase 4 rollout.

## Enforcement

Frontend may hide sidebar items using the same entitlement payload.

That is not security. Every CRM route must also pass:

```
protect -> requireTenant -> requireActiveSubscription -> requireModule -> requireRole
```

Until Phase 4 ships, keep serving current working routes so production CRM behaviour does not break.
