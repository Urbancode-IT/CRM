# Product Requirements — Tusion SaaS

## Product

Tusion is a multi-tenant education CRM owned and operated by UrbanCode.

UrbanCode sells plans to tuition centres, coaching institutes, training academies, dance academies, and other education businesses. Each client receives an independent CRM workspace. UrbanCode manages the platform from a Super Admin control plane.

## Actors

| Actor | Responsibility |
|---|---|
| UrbanCode Super Admin | Clients, plans, modules, subscriptions, integrations, usage, billing, support, audit |
| Client Owner | Full workspace administration for one tenant |
| Client Admin | Operational administration without platform control |
| Client Staff / Instructor | Day-to-day CRM work within assigned permissions |
| Parent | Parent portal for linked students |

## Current product (already working)

The live app is a React + Express CRM on PostgreSQL/Prisma with shared-database tenancy (`tenantId` on rows).

Working areas include students, batches, instructors, attendance, payments, tasks, dashboard, reports (CSV), parent portal, forms, workflows, custom modules, recycle bin, public check-in, billing, invites, MFA/OTP/Google sign-in, Gemini student analysis, AI centre-summary settings, and a separate `/owner-rent` operational page.

## Completed / incomplete / missing

| Status | Items |
|---|---|
| Completed | Shared-DB CRM, auth, invites, plans/billing checkout, CSV reports, student analysis, owner vault, Linode/Vercel deploy scripts |
| Incomplete | Super Admin (APIs exist, UI redirected), plan limits without module entitlements, staff roles, parent data on students, reports, multi-branch tags, platform-level email/AI |
| Missing | Per-client databases, connection manager, encrypted secret references, plan CRUD UI, courses module, partial payments, Excel export, AI assistant/risk/fees/drafting/Q&A, automated tests |

## Target product

### Super Admin

UrbanCode administrators manage:

1. Overview Dashboard
2. Client Management
3. Plan Management
4. Module Management
5. Plan-Module Mapping
6. Subscription Management
7. Client Usage Monitoring
8. Integration Management
9. Database Connection Monitoring
10. Billing Management
11. Invoice Management
12. Support Management
13. Audit Logs
14. Platform Settings

Dashboard values must come from real master-database records. Super Admin must not have unrestricted access to client student, parent, attendance, payment, or private business records.

### Client CRM

Preserve and improve:

- Students, Parents and Parent Portal, Courses, Batches, Staff
- Attendance, Payments, Tasks, Reports
- Email Automation, AI Features, Multi-Branch
- Existing extras: forms, workflows, custom modules, recycle bin, public check-in

### Plans

Configurable Basic, Standard, Advanced, and Custom plans. Super Admin can create/edit plans, set pricing and limits, assign modules, and grant a custom module combination. Backend middleware enforces module access.

### Data isolation

- Master database: SaaS control-plane data only
- Tenant databases: one PostgreSQL database per client
- No silent fallback from a tenant database to the master database

### AI

Keep Gemini. Implement tenant-scoped features in this order:

1. Student Progress Analysis
2. Attendance Risk Detection
3. Fee Insights
4. AI CRM Assistant
5. AI Email Drafting
6. AI Report Generator
7. AI Document Q&A

AI must not execute unrestricted SQL or mix tenant data.

## Non-goals for the current increment

- Do not introduce MongoDB/Mongoose
- Do not rewrite the CRM from scratch
- Do not split live shared-database client records without approval and a verified backup
- Do not remove `/owner-rent` or other working operational pages
