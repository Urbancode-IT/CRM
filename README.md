# Tusion

**Tusion** is a multi-tenant education CRM owned and operated by **UrbanCode**.

UrbanCode sells Tusion plans to tuition centres, coaching institutes, training academies, dance academies, and other education businesses. Each customer gets an independent CRM workspace. UrbanCode manages clients, plans, modules, subscriptions, integrations, and platform usage from a separate Super Admin control plane.

This README replaces the old “Tuition CRM / MongoDB” notes. The live application already runs on **PostgreSQL + Prisma**. MongoDB/Mongoose is not the working stack.

---

## 1. Product vision

| Actor | What they do |
|---|---|
| **UrbanCode Super Admin** | Onboards clients, assigns plans/modules, monitors subscriptions, integrations, usage, billing, support, and audit logs |
| **Client Owner / Admin / Staff** | Runs their own CRM: students, attendance, fees, tasks, reports, and enabled extras |
| **Parent** | Uses the parent portal for the linked student’s centre data |

Each client may enable only the modules included in the active subscription. Frontend sidebar hiding is not security. The backend must enforce membership, tenant status, subscription, module entitlement, and user permission on every request.

**Non-negotiable data rule:** UrbanCode’s master database stores SaaS control-plane data only. Client business records (students, parents, attendance, fees, tasks, private documents) must live in that client’s own database.

---

## 2. Current system (what exists today)

The current product is a working React + Express CRM. Control-plane features (Super Admin, plans, modules, encrypted connection metadata) are in place. Client CRM rows still share one PostgreSQL database until an approved per-client split. Dedicated connections can be saved, but traffic does not switch while student or fee rows remain on the shared database.

### Stack in production code

| Layer | Actual implementation |
|---|---|
| Frontend | React 18, Vite, React Router, Tailwind CSS, Axios |
| Backend | Node.js, Express, Prisma 6, PostgreSQL |
| Auth | httpOnly cookies, JWT access/refresh, bcrypt, MFA, Google sign-in, OTP |
| Email | Nodemailer SMTP (platform-level env vars) |
| AI | Google Gemini, per-student progress analysis |
| Jobs | `node-cron` inside the API process |
| Deploy | Vercel frontend, Linode API + PM2 + Nginx + PostgreSQL |

### Working CRM features

- Student records, import, family view, certificates, ID cards, recycle bin
- Batches and instructor/staff records
- Daily attendance, QR/public check-in, end-of-day auto-absent
- Monthly fee records, receipts, overdue reminders, UPI/pay links
- Tasks, including daily/weekly/monthly recurring templates
- Dashboard, reports, CSV export
- Parent portal
- Forms, workflows, custom module studio
- Messaging / WhatsApp hooks, centre-desk and ops extras
- Self-serve register, trial workspace, staff invites
- Plan limits, billing checkout (Razorpay / Cashfree / simulated)
- Super-admin APIs and a separate owner vault at `/owner-rent`

### Current architecture limit

All tenants currently share **one PostgreSQL database**. Isolation is by `tenantId` on rows, not by a separate client database. Dedicated connections can be saved, but live CRM traffic is not migrated until an approved backup and split. See `docs/PRODUCTION_READINESS_REPORT.md`.

```
Browser
  -> API
    -> one Prisma client (DATABASE_URL)
      -> one PostgreSQL database
           tenants + plans + subscriptions
           AND students / attendance / payments / tasks
```

That model is useful today, but it does **not** meet the UrbanCode SaaS requirement.

---

## 3. Target architecture

Build two separate application areas and two separate data planes.

```
UrbanCode Super Admin UI          Client CRM UI
            \                       /
             \                     /
              -> Tusion API
                    |
        +-----------+-----------+
        |                       |
 Master DB (control plane)   Tenant DB manager
 UrbanCode PostgreSQL        Client A PostgreSQL
                             Client B PostgreSQL
                             Client C PostgreSQL
```

### A. UrbanCode Master Database (control plane)

Stores only SaaS management data:

- Client / tenant identity, owner contact, status
- Plans, modules, plan-module mapping, tenant entitlements
- Subscriptions, invoices, platform payments
- Database connection **metadata** and secret **references**
- Integration provider + status (not raw credentials)
- Usage statistics, support tickets, audit records

Must **not** store:

- Student records
- Parent records
- Attendance
- Student fee payments
- Client tasks
- Client private documents

### B. Client-owned database (data plane)

Each client has a separate PostgreSQL database for CRM business data.

Example:

- UrbanCode demo centre → its own student / attendance / payment / task database
- ABC Tuition → separate database
- XYZ Academy → separate database

Every authenticated CRM request must:

1. Authenticate the user
2. Resolve tenant membership (never trust a browser-supplied tenant ID alone)
3. Check tenant + subscription status
4. Check module entitlement and role permission
5. Open **that tenant’s** database connection
6. Reject the request if the tenant DB is unavailable

The API must **not** silently fall back to the master database if a client DB connection fails.

### C. Database decision

| Option | Decision |
|---|---|
| Keep MongoDB | No. It is not the working stack |
| Mix Prisma and Mongoose | No |
| Master DB | PostgreSQL + Prisma |
| Client DBs | PostgreSQL. Prisma for schema; a connection manager selects the tenant URL at request time |
| Destructive split of existing data | Only after explicit approval **and** a verified backup |

---

## 4. Applications to build

### Application 1 — UrbanCode Super Admin Dashboard

Only for UrbanCode platform administrators.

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

Dashboard numbers must come from real master-database records. No fake stats. Super Admin may see plan, usage, and integration health. Super Admin must not become a back door into another client’s student/fee tables.

### Application 2 — Client CRM Dashboard

Each client gets a workspace and login. The sidebar shows only modules allowed by the active plan **and** the user’s permissions.

Core modules to complete / preserve:

| Module | Notes |
|---|---|
| Students | Already exists; keep search, filters, profile, archive/history |
| Parents | Add a staff parent module; keep the parent portal |
| Courses | New first-class module (today subjects live on student/batch) |
| Batches | Already exists |
| Staff | Instructors exist; complete roles/permissions/batch assignment |
| Attendance | Already exists, including automation |
| Payments | Keep current flow; add partial payments |
| Tasks | Already exists, including recurring jobs |
| Reports | Keep CSV; add PDF and Excel export |
| Email automation | Move from platform SMTP to client-owned SMTP / Google where configured |
| AI analysis / assistant | Keep current Gemini analysis; add tenant-scoped AI modules later |
| Multi-branch | Exists only as light branch tags; complete as an entitled module |

Do not delete working extras already in the product (forms, workflows, custom modules, parent portal, recycle bin, public check-in) unless a later approved change replaces them.

---

## 5. Plans, modules, entitlements

Plans and module access must be data-driven. Do not hardcode plan access in React components.

Initial plan examples (Super Admin can change them later):

| Plan | Typical modules |
|---|---|
| Basic | Dashboard, Students, Courses, Attendance |
| Standard | Basic + Parents, Batches, Staff, Payments, Tasks, Email Automation |
| Advanced | Standard + Reports, AI Analysis, AI Assistant, Multi-Branch |
| Custom | Super Admin selected modules |

Each module in the registry needs:

- Unique module ID, name, description, icon, route
- Required permissions and dependencies
- Active / available status

Backend middleware order:

```
Authenticate
  -> Resolve tenant membership
  -> Check tenant status
  -> Check subscription status
  -> Check module entitlement
  -> Check user permission
  -> Use tenant DB connection
  -> Allow or reject
```

Subscription expiry / grace period may restrict features. Expiry must **never** delete client data.

---

## 6. Client onboarding

Guided Super Admin flow:

1. **Add client** — institute name, owner, email, phone, address, business type  
2. **Select plan** — Basic / Standard / Advanced / Custom  
3. **Assign modules** — from the plan, with authorized extras  
4. **Create client account** — invitation email, verify, set password, activate membership  
5. **Database setup** — PostgreSQL host/port/db/user/password/SSL, test connection, least-privilege user  
6. **Email integration** — SMTP first; Google OAuth where appropriate; send a test email  
7. **Other integrations** — Gemini, payment gateway, file storage, extra email providers  
8. **Activate workspace** — only after required setup and subscription checks  

Rules:

- Never display a stored password again
- Never return connection strings in API responses, frontend state, or logs
- Store credentials encrypted; master DB keeps only metadata + secret references
- Super Admin defines which integrations are mandatory per plan

---

## 7. Integration architecture

```
integrations/
  database/     databaseManager, postgresAdapter, connectionValidator
  email/        smtpAdapter, googleOAuthAdapter
  ai/           geminiAdapter
  payments/     providerAdapter
  storage/      storageAdapter
```

- Credentials never go in frontend env vars
- Raw secrets never sit in the master database
- Each integration has provider, config form, test action, status, last tested time, error, disconnect
- URL-only config is not enough where OAuth is required

---

## 8. AI features

Keep the existing Gemini integration. Add provider-independent AI services later.

Planned modules:

1. AI Student Progress Analysis (already exists in basic form)
2. AI Attendance Risk Detection
3. AI Fee Insights
4. AI CRM Assistant
5. AI Report Generator
6. AI Email Drafting
7. AI Document Q&A

Reference catalog studied: [500 AI Agents Projects](https://github.com/ashishpatel26/500-AI-Agents-Projects). That repo is a Python agent collection, not Tusion. Reuse **patterns only**. Do not copy SQL-generating agents, pandas code-execution agents, or Python frameworks into this Node app.

AI rules:

- Read data only through authorized tenant-scoped backend services
- No unrestricted SQL from the model
- Natural-language reports map to approved report functions
- Sensitive writes need confirmation
- Tenant A data never enters Tenant B context
- Prefer PII minimization before sending text to an LLM

---

## 9. Security requirements

- Secure auth, password hashing, httpOnly cookies, session revoke
- RBAC + tenant membership validation
- Backend module entitlement checks
- Rate limiting, request validation, CORS, CSRF, XSS, SQL injection protection
- Secret encryption and credential rotation
- Audit logs
- Tenant DB isolation
- Secure payment webhooks and file access
- Backups and recovery
- Automated tests proving Client A cannot read Client B data

A browser `X-Tenant-Id` header is a hint only. Membership must be proven server-side.

---

## 10. Repository layout (current)

```
tusion/
  README.md
  backend/
    prisma/                 # PostgreSQL schema + migrations
    src/
      config/               # db, mailer, ai
      constants/            # module catalog, templates
      controllers/
      jobs/                 # payment, attendance, tasks, OTP cleanup
      middleware/           # auth, CSRF, rate limit, sanitize
      routes/
      services/
      utils/
      app.js
      server.js
      seed.js
    deploy/                 # Linode / Nginx helpers
    ecosystem.config.cjs
  frontend/
    src/
      components/
      context/
      pages/
      services/
      App.jsx
```

Target additions (incremental, not a rewrite):

```
docs/                       # architecture and roadmap
backend/src/integrations/   # adapters
backend/src/tenancy/        # tenant resolution + DB manager
backend/src/entitlements/   # plan/module checks
backend/tests/              # isolation and SaaS tests
```

Keep the existing controller/service/route layout where it already works. Do not rewrite the app just to rename folders.

---

## 11. Local setup (current working app)

### Prerequisites

- Node.js 18+
- PostgreSQL 14+

### Backend

```bash
cd backend
cp .env.example .env
# set DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npx prisma generate
npm run prisma:deploy
npm run seed
npm run dev
```

API: `http://localhost:5000`  
Health: `http://localhost:5000/api/health`

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

App: `http://localhost:5173` (or the next free Vite port)

Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`.

### Optional platform email / AI (current behaviour)

These are still **platform** env vars. Target SaaS will move them to per-client encrypted integrations.

```
EMAIL_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...

AI_ENABLED=true
GEMINI_API_KEY=...
```

### Cron

```
PAYMENT_REMINDER_CRON=0 8 * * *
ATTENDANCE_AUTOMARK_CRON=0 20 * * *
TASK_AUTOMATION_CRON=0 6 * * *
```

---

## 12. Implementation roadmap

Do not generate the whole platform in one pass. Preserve working features. Prefer reversible migrations.

| Phase | Work |
|---|---|
| **0** | Audit (done). Write architecture docs. No destructive DB split yet |
| **1** | Master DB design, tenant model cleanup, auth, tenant resolution |
| **2** | Super Admin client registration, invitations, membership, RBAC |
| **3** | Tenant DB connection manager, encrypted secrets, connection test/isolation |
| **4** | Plan CRUD, module registry, plan-module mapping, entitlement middleware |
| **5** | Point Student / Attendance / Payment / Task / Dashboard at the tenant DB |
| **6** | Client email, payment integrations, reports, file storage |
| **7** | AI modules using tenant-scoped services only |
| **8** | Super Admin analytics, usage, billing, support |
| **9** | Isolation tests, security tests, performance, production deploy |

After every phase: tests, lint, frontend build, backend checks, docs update, completed vs pending report.

### Approval gates

Stop and ask before:

- Splitting existing shared-DB client data into separate databases
- Dropping or rewriting Prisma models that hold live student/payment data
- Changing production `DATABASE_URL` or Linode/Vercel deploy wiring
- Removing `/owner-rent` or other live UrbanCode operational pages

---

## 13. Testing bar

Must cover, with real isolated test databases where the feature touches tenant data:

- Registration, invitation, login
- Tenant resolution and membership spoofing
- DB connect / disconnect / credential rotation
- Plan and module assignment
- Subscription expiry and module denial
- Integration success and failure
- Student CRUD, attendance, payments, tasks
- **Tenant A cannot access Tenant B business data**

No feature is complete without that isolation test.

---

## 14. Deployment

Keep the current production split unless a later review replaces it:

- Frontend: Vercel (`frontend/`)
- Backend: Linode VPS, Node, PM2, Nginx, HTTPS
- Database today: one PostgreSQL on/near the VPS
- Target: UrbanCode master PostgreSQL + per-client PostgreSQL databases

Production needs:

- HTTPS, secret management, health checks, error logs
- Background workers separate from request handling where jobs can duplicate writes
- Database backups and rollback
- No client DB credentials in deploy logs

Current helpers:

- `backend/deploy/setup-linode.sh`
- `backend/deploy/nginx-tusion-api.conf`
- `backend/deploy/deploy.sh`
- `backend/ecosystem.config.cjs`

### Releasing the API

Vercel deploys the frontend on every push to `main`. The API is released by hand on the server:

1. Back up the database (`docs/BACKUP_AND_RESTORE.md`).
2. Run `backend/deploy/deploy.sh`.
3. If it stops with Prisma error `P3005`, the database was created with `db push` and has no migration history. The old API is still running. Compare the database with the first migration, then run once in `backend/` and repeat step 2:

   ```bash
   npx prisma migrate resolve --applied 20260320120000_init
   ```

Payments are confirmed by webhooks as well as by the browser. Register these in the gateway dashboards:

- Razorpay: `https://<api host>/api/billing/webhook/razorpay`, events `payment.captured` and `order.paid`, with the secret in `RAZORPAY_WEBHOOK_SECRET`
- Cashfree: `https://<api host>/api/billing/webhook/cashfree`

---

## 15. Development rules

- Do not delete working features
- Do not use fake production data or fake dashboard numbers
- Do not hardcode plans or module access in UI
- Do not mix client business data into the UrbanCode master database
- Do not expose database credentials
- Do not trust tenant IDs from the browser
- Do not silently ignore DB errors or fall back to the master DB
- Do not claim placeholder APIs are complete
- Keep existing Tusion CRM behaviour unless a phase explicitly replaces it

---

## 16. Documentation set (next writing task)

These files live under `docs/` and were written in Phase 0 before large-scale implementation:

1. `PRODUCT_REQUIREMENTS.md`
2. `SAAS_ARCHITECTURE.md`
3. `DATABASE_ARCHITECTURE.md`
4. `MASTER_DATABASE_ERD.md`
5. `TENANT_DATABASE_ARCHITECTURE.md`
6. `MODULE_CATALOG.md`
7. `PLAN_MODULE_MAPPING.md`
8. `INTEGRATION_ARCHITECTURE.md`
9. `API_SPECIFICATION.md`
10. `SECURITY_ARCHITECTURE.md`
11. `FRONTEND_ROUTE_STRUCTURE.md`
12. `BACKEND_FOLDER_STRUCTURE.md`
13. `IMPLEMENTATION_ROADMAP.md`
14. `TESTING_STRATEGY.md`
15. `DEPLOYMENT_PLAN.md`

---

## 17. Goal

UrbanCode owns and manages Tusion.

UrbanCode can see every client’s plan, modules, usage, subscription, and integration status.

Each client has a separate CRM workspace, a separate database, and its own integration accounts wherever supported.

A client can use only the modules included in the plan.

UrbanCode operates the SaaS platform without mixing customer business data into the UrbanCode master database.
