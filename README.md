<h1 align="center">Stock Easy</h1>
<p align="center"><b>Expiry-aware pharmacy inventory, billing and analytics · Multi-tenant SaaS architecture</b><br/>Track batch expiries, preview FEFO billing, analyze sales and manage pharmacy operations within a tenant-scoped workspace.</p>
<p align="center">
  <a href="https://stock-easy-gamma.vercel.app/"><img src="https://img.shields.io/badge/Live_Demo-4F46E5?style=flat-square&logo=vercel&logoColor=white" alt="Live demo"/></a>
  <a href="https://github.com/shayantanghosh-dev/stock-easy/actions/workflows/ci.yml"><img src="https://github.com/shayantanghosh-dev/stock-easy/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"/></a>
  <a href="https://nextjs.org/docs"><img src="https://img.shields.io/badge/Next.js_15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15"/></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19"/></a>
  <a href="https://expressjs.com/"><img src="https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white" alt="Express"/></a>
  <a href="https://www.typescriptlang.org/docs/"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript"/></a>
  <a href="https://www.postgresql.org/docs/"><img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL"/></a>
  <a href="https://www.prisma.io/docs/"><img src="https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma"/></a>
</p>

[![Live Stock Easy dashboard with synthetic revenue and FEFO stock alerts](docs/screenshots/dashboard.jpg)](docs/screenshots/dashboard.jpg)

## Overview

Stock Easy demonstrates a multi-tenant pharmacy operations platform addressing batch expiry, inconsistent stock counts and billing reconciliation. Instead of treating inventory as a single number, it models batches and their expiry dates, reconciles movements with invoices and computes financial totals on the server.

**[Open the live demo](https://stock-easy-gamma.vercel.app/)** · [Screenshots](#live-screens) · [Architecture](#architecture-at-a-glance) · [Local setup](#quickstart-local) · [Testing](#quality-and-ci) · [Deployment](#deployment) · [Documentation](#documentation) · [Release readiness](docs/RELEASE_READINESS.md)

### Explore the hosted demo

The branded sign-in screen renders while the API restores the session; a connection notice appears if the free service is waking. Choose **Explore sample pharmacy** on the sign-in page. View the synthetic dashboard, medicines, batches, invoices and analytics. In POS, add **Demo bandage** to the cart: the expired batch is excluded and the valid batch (#SAMPLE-4-2, December 2028 expiry) is selected, with a ₹38.00 estimate for one unit at the captured date. No inventory change or real sale occurs. Checkout, administrative writes, KYC and paid AI calls are intentionally disabled for this sample identity.

### Live screens

| Expiry-aware batch inventory | FEFO cart estimate |
|---|---|
| [![Live batch list: expired, expiring and next FEFO stock](docs/screenshots/batches.jpg)](docs/screenshots/batches.jpg) | [![Live POS cart: excludes expired stock and estimates pricing](docs/screenshots/fefo-cart.jpg)](docs/screenshots/fefo-cart.jpg) |

Screenshots captured from the live read-only sample pharmacy on 29 December 2026. Amounts, products and stock are synthetic; this does not demonstrate a completed live sale.

## Highlights

| Capability | Engineering detail |
|---|---|
| **FEFO billing** | Each POS sale decrements stock from the nearest-expiry batch first, transactionally (advisory lock + `SELECT … FOR UPDATE`), with returns/voids restoring exact batches via a stock-movement ledger. |
| **Multi-tenant** | Every pharmacy is a tenant (`shops` row). `shop_id` scopes every query; PostgreSQL **Row-Level Security** is available as defense-in-depth. Client-supplied `shop_id` is never trusted. |
| **RBAC** | Three roles — `central_admin` (license verification + platform oversight), `shop_owner`, `shop_staff` — enforced from the JWT through middleware. |
| **Analytics** | Revenue, top medicines, expiring-soon, dead-stock, low-stock, inventory valuation — an executive dashboard + a dedicated analytics view. |
| **GenAI assistant** | Natural-language questions answered via **tool-calling over a fixed set of safe, read-only analytics reports** — never raw LLM SQL. |
| **Subscriptions** | Plan tiers + entitlement model with an admin plan manager. |
| **Money contract** | All money is `Decimal`, ROUND_HALF_UP @2dp, GST tax-exclusive, serialized as 2dp strings — never floats. |
| **Responsive UI** | Responsive (sidebar-to-drawer layout + bottom tab bar), table-to-card transforms, designed loading/empty/error states, WCAG-AA-minded. Historical Lighthouse report for production `/login`: Perf 94 · A11y 95 · Best-Practices 96 · SEO 100; not a current re-test. |

**Screenshots:** see [`docs/screenshots/`](docs/screenshots/) · **Design system:** [`apps/web/DESIGN_SYSTEM.md`](apps/web/DESIGN_SYSTEM.md)

---

## Architecture at a glance

```mermaid
flowchart LR
  subgraph U["Users"]
    A["Central Admin"]
    O["Shop Owner"]
    S["Shop Staff"]
  end
  U -->|HTTPS| WEB["Next.js 15 web client<br/>apps/web"]
  WEB -->|"REST /api/v1 · JWT (Bearer) + httpOnly refresh cookie"| API["Express API · modular monolith<br/>apps/api"]
  API -->|Prisma · tenant-scoped| DB[("PostgreSQL<br/>RLS + shop_id scoping")]
  API -->|tool-calling over safe reports| AI["Google Gemini<br/>gemini-2.5-flash"]
```

A **modular monolith** API (routes → controller → service → repository → Prisma; cross-cutting concerns
in middleware) talks to PostgreSQL. The web client is a Next.js App-Router SPA-style client that uses a
typed Axios layer + TanStack Query. Full as-built detail + diagrams: **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)**.

---

### Domain workflow: FEFO sale

```mermaid
flowchart TD
    C["Build cart"] --> T["Validate tenant, role and request"]
    T --> L["Lock eligible inventory rows"]
    L --> E["Exclude expired / depleted batches"]
    E --> O["Allocate earliest-expiring stock first"]
    O --> M["Calculate Decimal totals and GST"]
    M --> B["Persist bill and batch allocations"]
    B --> S["Record stock movements and commit"]
    S --> I["Return invoice"]
    E -->|Insufficient stock| F["Reject without committing"]
```

The local/full application uses database transactions and stock-movement history so concurrent sales cannot blindly consume the same stock. Returns and voids restore original allocated batches. The hosted public flow only previews the estimate. See the [as-built architecture](docs/ARCHITECTURE.md) for implementation details and the [design system](apps/web/DESIGN_SYSTEM.md) for UI conventions.

### Role and access boundaries

| Role | Main workflow |
|---|---|
| Central administrator | Review pharmacy onboarding, tenant and plan management |
| Shop owner | Manage their own stock, staff, invoices, analytics and settings |
| Shop staff | Perform authorized operational workflows in their assigned pharmacy |
| Portfolio guest | Read-only synthetic tenant; no persistent writes, KYC or paid AI |

## Repository layout

```
stock-easy/
├─ apps/
│  ├─ api/                 Express + TypeScript + Prisma (the backend)
│  │  ├─ src/              routes · controllers · services · repositories · middleware
│  │  ├─ prisma/           schema · migrations · seed/ · rls.sql
│  │  └─ tests/            Vitest integration tests (real PostgreSQL via Testcontainers)
│  └─ web/                 Next.js 15 + React 19 (the frontend)
│     ├─ src/app/          App Router route groups: (auth) · (app)
│     ├─ src/components/   ui/ (primitives) · shared/ · layout/
│     ├─ src/features/     dashboard · billing/pos · medicines · analytics · ai · admin · …
│     └─ DESIGN_SYSTEM.md  the "Slate Pro" design language
├─ .github/workflows/ci.yml
├─ docs/                   architecture · deployment · operations · environment · observability
├─ ARCHITECTURE.md         original design spec / roadmap
└─ PRODUCTION_READINESS.md security · performance · accessibility hardening report
```

> Tech: **Web** — Next.js 15, React 19, TanStack Query, Radix UI, Tailwind, Recharts, React-Hook-Form + Zod, Sonner.
> **API** — Express, Prisma 6, PostgreSQL, JWT + bcrypt, Helmet, express-rate-limit, Pino, Zod, `@google/genai`.

---

## Quickstart (local)

**Prerequisites:** Node.js 20 or newer (CI uses 20), PostgreSQL 14+ (16+ recommended), npm.

> Use a fresh disposable database only. The demo seed routine clears and regenerates tenant data while preserving the existing central administrator and plans. Never seed a production database or one containing valuable data.

```bash
git clone https://github.com/shayantanghosh-dev/stock-easy.git
cd stock-easy
# 1) API
cd apps/api
cp .env.example .env                 # configure DATABASE_URL, DIRECT_URL and unique JWT secrets
# Set a unique SEED_PASSWORD before running the demo seed.
npm ci
npm run prisma:generate
npm run db:migrate                   # apply migrations  (prisma migrate deploy)
npm run db:seed                      # rich demo dataset (8 shops, 304 meds, 550 batches, 930 bills)
npm run dev                          # → http://localhost:4000  (GET /health → 200)

# 2) Web (second terminal, from repository root)
cd apps/web
cp .env.example .env.local           # NEXT_PUBLIC_API_URL defaults to http://localhost:4000/api/v1
npm ci
npm run dev                          # → http://localhost:3000
```

### Hosted recruiter demo
Open [Stock Easy](https://stock-easy-gamma.vercel.app/) and choose **Explore sample pharmacy**. This read-only, synthetic tenant lets visitors inspect inventory, batch expiries, analytics, invoices and FEFO cart estimates without registration or KYC. The API denies persistent mutations and cost-bearing AI requests for the sample identity. Free hosting can cold-start. Runtime rate limits apply before JSON parsing; malformed and oversized bodies produce 400 and 413 without reflecting the submitted content. Logs omit query strings and raw error messages. Use local deployment for full checkout, KYC and admin workflows; never enter real patient or pharmacy documents in the hosted demo.

### Local test accounts

Seed only a fresh disposable development database. Configure a unique local seed password using the `SEED_PASSWORD` environment variable; never reuse a development credential in an internet-accessible deployment. Full self-hosted testing supports central administrator, pharmacy owner and pharmacy staff accounts. The hosted portfolio uses a separate synthetic read-only identity and rejects the default seed credential.


---

## Common scripts

**`apps/api`** — `npm run dev` · `build` · `start` · `typecheck` · `prisma:generate` · `db:migrate` · `db:seed` · `db:reset` · `seed:verify` · `test` / `test:ci`
**`apps/web`** — `npm run dev` · `build` · `start` · `typecheck` · `lint`

---

## Quality and CI

Every PR + push to `main` runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml):

- **Web** — typecheck · lint · production build · prod-dependency audit
- **API** — typecheck · build · prod-dependency audit
- **API tests** — Vitest integration suite on a real PostgreSQL 16 (Testcontainers), with coverage

CI publishes current verification status. API coverage includes malformed/oversized JSON handling, request ID propagation, read-only demo access and tenant isolation. Dependency advisories change over time. [CI runs](https://github.com/shayantanghosh-dev/stock-easy/actions/workflows/ci.yml) · See the [20-control release readiness checklist](docs/RELEASE_READINESS.md) for security, testing, observability, operational limits and recovery procedures. Rerun CI and review advisories before release. Hardening details: **[`PRODUCTION_READINESS.md`](PRODUCTION_READINESS.md)**.

---

## Deployment

The hosted architecture is Vercel (web), Render (API) and PostgreSQL (database). Stock Easy is live as a portfolio demonstration, not a certified clinical, pharmacy or financial system. No real patient records or identity documents should be submitted. Temporary free-host interruptions may occur. A durable release requires managed backups, tenant-boundary review, compliance review, monitoring and real operational acceptance testing.


Enable the recruiter workspace with `PORTFOLIO_DEMO_ENABLED=true` on the API and `NEXT_PUBLIC_PORTFOLIO_DEMO=true` on the web build. Normal self-hosted operation leaves both flags disabled.

Designed to deploy as three pieces — **Next.js web**, **Node/Express API**, **managed PostgreSQL** —
with no architecture changes. Step-by-step (Vercel + Render/Railway/Fly + Neon/Supabase/RDS), env setup,
migrations, rollback, and cross-site cookie configuration: **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)**.

---

## Documentation

| Doc | What's inside |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | As-built architecture + Mermaid diagrams (system, auth, RBAC, multi-tenant, FEFO, AI, deployment, data flow) |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Production deployment guide + hosting options |
| [`docs/ENVIRONMENT.md`](docs/ENVIRONMENT.md) | Every environment variable, for API and web |
| [`docs/OPERATIONS.md`](docs/OPERATIONS.md) | Migrations, backups, recovery, rollback, secrets, maintenance |
| [`docs/OBSERVABILITY.md`](docs/OBSERVABILITY.md) | Health checks, logging, error monitoring (Sentry-ready) |
| [`apps/web/DESIGN_SYSTEM.md`](apps/web/DESIGN_SYSTEM.md) | The "Slate Pro" design system |
| [`PRODUCTION_READINESS.md`](PRODUCTION_READINESS.md) | Security / performance / accessibility hardening report |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Original design spec & roadmap |


### Live end-to-end verification

The [live E2E workflow](https://github.com/shayantanghosh-dev/stock-easy/actions/workflows/live-e2e.yml) tests the read-only sample pharmacy, inventory and detail routes, expiry/FEFO estimates, restricted admin routes, subscription previews and logout. The [post-deployment live rerun](https://github.com/shayantanghosh-dev/stock-easy/actions/runs/52795026949/attempts/2) passed all 100 checks with zero failures or uncaught browser exceptions. The initial 320 px subscription page overflow (372 px document width) was fixed: the rerun measures 320 px with no overflow. Synthetic plan fixtures reproduce the regression in isolated browser CI. No purchase, KYC submission, real patient data or persistent sale is performed.

---

<div align="center">
<sub>Built as a full-stack engineering portfolio project. Monetary calculations, FEFO allocation and tenant
isolation are exercised by an integration test suite running against real PostgreSQL.</sub>
</div>


## Release verification

[Browser verification](https://github.com/shayantanghosh-dev/stock-easy/actions/workflows/browser-verification.yml) | [Database verification](https://github.com/shayantanghosh-dev/stock-easy/actions/workflows/database-verification.yml) | [Release readiness and limitations](docs/RELEASE_READINESS.md)

Chromium verifies sign-in, sample pharmacy and FEFO cart at 320, 390, 768 and 1440 CSS pixels. Checks cover document overflow, keyboard focus, accessible names, WCAG A/AA contrast, and a 20-second local interaction budget. The POS uses wrapping layouts, named GST/payment selectors and a wrapping checkout control. PostgreSQL 16 CI exercises Prisma migrate deploy, safe replay and restoration of a disposable synthetic database using the matching PostgreSQL container client. No live pharmacy records are involved.
