# Frontend Route Structure

Stack: React 18, Vite, React Router, Tailwind CSS.

## Live public routes

| Path | Page |
|---|---|
| `/` | Home |
| `/login` | Login |
| `/forgot-password` | Forgot password |
| `/register` | Self-serve register |
| `/parent` | Parent portal |
| `/attendance/check-in` | Public attendance check-in |
| `/trial/:slug` | Public trial booking |
| `/consent/:slug/:formId` | Public consent |
| `/invite/:token` | Staff invite accept |
| `/f/:token` | Public form |
| `/owner-rent` | Existing UrbanCode operational vault (keep) |

## Live authenticated CRM routes

Onboarding: `/onboarding`, `/feature-intro`  
Account: `/account`, `/app/settings`

Under `/app` layout:

- `/app` Dashboard
- `/app/students`, `/app/students/:id`
- `/app/batches`
- `/app/instructors`
- `/app/attendance`
- `/app/payments`
- `/app/tasks`
- `/app/modules`, `/app/modules/:moduleId/sections/:sectionId`
- `/app/forms`
- `/app/workflows`
- `/app/reports`
- `/app/messages`
- `/app/centre-desk`
- `/app/ops`
- `/app/recycle-bin`
- `/app/billing`
- `/app/admin` (currently points users to `/owner-rent`)

## Target Super Admin routes

Separate navigation from client CRM. Suggested prefix: `/platform`.

- `/platform` Overview
- `/platform/clients`
- `/platform/plans`
- `/platform/modules`
- `/platform/plan-modules`
- `/platform/subscriptions`
- `/platform/usage`
- `/platform/integrations`
- `/platform/databases`
- `/platform/billing`
- `/platform/invoices`
- `/platform/support`
- `/platform/audit`
- `/platform/settings`

These routes are not built yet. Do not add empty placeholder pages and call them complete.

## Target client CRM additions

Keep current `/app` routes. Add when implemented:

- `/app/parents`
- `/app/courses`
- `/app/ai` (assistant, risk, fees, drafts, documents)

Sidebar items must come from backend entitlements, not hardcoded plan names in React.

## Permission-aware UI

- Super Admin nav
- Client Owner nav
- Client Admin nav
- Client Staff nav

Frontend hiding is UX only. APIs still enforce access.
