# Module Catalog

Two catalogs exist today. They must not be collapsed into one table.

## 1. Tenant CRM extras (`constants/moduleCatalog.js`)

Zoho-style optional modules (leads, homework, inventory, payroll, and others). Tenants install these into `CustomModule`. Access currently uses hardcoded `minPlan` ranks: `trial < basic < standard < premium`.

This catalog stays. Super Admin plan mapping will later replace hardcoded ranks.

## 2. SaaS platform registry (`PlatformModule`)

Core product modules that plans can enable or disable:

| Key | Name | Current status |
|---|---|---|
| `dashboard` | Dashboard | Working |
| `students` | Students | Working |
| `parents` | Parents | Parent fields + portal; staff parent module incomplete |
| `parent_portal` | Parent Portal | Working |
| `courses` | Courses | Missing as a first-class module |
| `batches` | Batches | Working |
| `staff` | Staff | Instructors working; permission matrix incomplete |
| `attendance` | Attendance | Working |
| `payments` | Payments | Working; partial payments missing |
| `tasks` | Tasks | Working |
| `reports` | Reports | Working CSV; PDF/Excel incomplete |
| `email_automation` | Email Automation | Platform SMTP, not client-owned |
| `ai_analysis` | AI Analysis | Per-student Gemini analysis; improve in Phase 7 |
| `ai_assistant` | AI Assistant | Missing; also attendance risk, fee insights, drafting, report generator, document Q&A |
| `multi_branch` | Multi-Branch | Light branch tags only |
| `forms` | Forms | Working extra — preserve |
| `workflows` | Workflows | Working extra — preserve |
| `custom_modules` | Custom Modules | Working extra — preserve |
| `messages` | Messages | Working extra — preserve |
| `recycle_bin` | Recycle Bin | Working extra — preserve |

Each registry row stores key, name, description, icon, route, permissions, dependencies, active flag, and availability flag.

## Enforcement

Frontend sidebar filtering is not sufficient. Phase 4 adds backend `requireModule` checks using `TenantModule` + subscription status.

Until Phase 4, registry rows are seeded and readable, but live CRM routes continue to serve existing working modules so current clients are not locked out.
