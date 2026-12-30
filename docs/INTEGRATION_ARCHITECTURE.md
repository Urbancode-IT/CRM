# Integration Architecture

## Current state

Integrations are mostly **platform environment variables**, not per-client adapters.

| Integration | Current implementation | Gap |
|---|---|---|
| Email | `config/mailer.js` + Nodemailer from `SMTP_*` | Not client-owned SMTP / Google OAuth |
| AI | `config/ai.js` Gemini from `GEMINI_API_KEY` | Not client-owned keys; one platform key |
| SaaS billing | Razorpay / Cashfree / simulated checkout | Platform keys; not tenant fee collection isolation |
| WhatsApp / SMS | Tenant settings JSON, fallback to env | Tokens stored in `Tenant.settings`; UI returns hints, not full secrets |
| Google sign-in | `GOOGLE_CLIENT_ID` | Platform auth, not email sending |
| File storage | Local/PDF generation; settings have storage flags | No tenant object-storage adapter |
| Database | One `DATABASE_URL` | No tenant connection manager |

`GET /api/system-settings/integrations` reports connected/not_configured from env and tenant messaging settings. That page is useful, but it is not the target secret-management design.

## Target adapters

Follow existing Node/Express conventions. Suggested layout:

```
backend/src/integrations/
  database/
    databaseManager.js
    postgresAdapter.js
    connectionValidator.js
  email/
    smtpAdapter.js
    googleOAuthAdapter.js
  ai/
    geminiAdapter.js
    aiService.js
  payments/
    providerAdapter.js
  storage/
    storageAdapter.js
```

Do not add a parallel Python runtime for these adapters.

## Secret rules

- Frontend env vars must never hold integration credentials
- Master DB stores metadata + `SecretReference` ids, never readable passwords or API keys
- API responses return status, last tested time, and error text only
- Stored passwords are write-only after save
- Rotation replaces the secret reference; old ciphertext is retired
- Logs must not print connection strings, SMTP passwords, or Gemini keys

## Per-integration contract

Each integration has:

- Provider
- Configuration form
- Test action
- Status
- Last tested date
- Error details
- Disconnect

Database setup additionally tests host, port, database name, user, SSL, network reachability, and least-privilege permissions.

Email setup supports SMTP first. Google OAuth is used where technically appropriate. A test email is required before marking email connected.

## AI architecture

Keep Gemini. Wrap it behind a provider-independent service.

```
Client CRM AI UI
  -> /api/ai/*  (auth + tenant + entitlement + AI rate limit)
    -> modules/ai/<feature>
      -> approved tenant-scoped report/query services
      -> integrations/ai/aiService
        -> geminiAdapter
```

Suggested feature folders (create when Phase 7 starts; do not duplicate existing analysis routes):

```
backend/src/modules/ai/
  studentAnalysis/
  attendanceRisk/
  feeInsights/
  crmAssistant/
  reportGenerator/
  emailDrafting/
  documentQA/
```

Existing `GET /api/analysis/:id` stays until the improved student analysis replaces it in place.

### AI feature rules

- Use authenticated tenant context
- Retrieve data only through approved backend services
- Never execute model-generated SQL
- Never give the model a master DB or unrestricted tenant connection
- Minimise PII in prompts
- Handle provider errors and rate limits
- Record usage metadata on the master plane (counts, not student rows)
- Require confirmation before sending email or other writes
- Tenant A data never enters Tenant B prompts

### Reference patterns (do not copy Python projects)

From [500 AI Agents Projects](https://github.com/ashishpatel26/500-AI-Agents-Projects):

| Tusion feature | Useful pattern | Do not copy |
|---|---|---|
| Student analysis, attendance risk, fee insights, reports | Data analysis over prepared stats | Pandas agent that executes generated Python |
| CRM assistant | Intent → approved function | LangChain SQL agent |
| Email drafting | Analyse request, draft, human review | CrewAI runtime |
| Document Q&A | Retrieve then answer from tenant files | LlamaIndex/Python stack |

## Client-owned credentials (Phase 6–7)

Where a client supplies SMTP, Gemini, or gateway keys:

1. Encrypt and store as `SecretReference`
2. Test the connection
3. Use that tenant’s adapter at runtime
4. Fall back to platform keys only if Super Admin explicitly allows platform fallback for that integration

Phase 3+ must not silently use another tenant’s credentials.
