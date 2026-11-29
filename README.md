<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/tamam-logo-light.svg" />
    <source media="(prefers-color-scheme: light)" srcset="apps/web/public/tamam-logo-dark.svg" />
    <img alt="Tamam Logo" src="apps/web/public/tamam-logo-dark.svg" width="72" height="72" />
  </picture>
</p>

<h1 align="center">Tamam — تمام</h1>

<p align="center">
  <strong>Automated payment proof reconciliation for WhatsApp &amp; Instagram sellers in Egypt.</strong><br />
  Matches buyer transfer screenshots (InstaPay, Vodafone Cash, Orange Cash, Etisalat Cash, WE Pay &amp; Egyptian banks) against live credit alerts before orders ship.
</p>

<p align="center">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-101214?style=flat-square" />
  <img alt="NestJS 11" src="https://img.shields.io/badge/NestJS-11-101214?style=flat-square" />
  <img alt="Prisma 7" src="https://img.shields.io/badge/Prisma-7-0B7A58?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-101214?style=flat-square" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind-v4-0B7A58?style=flat-square" />
</p>

---

## Interface Preview

### Arabic RTL Landing Page (Light Mode)
![Tamam Arabic RTL Landing Page — Light Mode](assets/screenshots/landing-ar-light.jpg)

### English LTR Landing Page (Dark Mode)
![Tamam English LTR Landing Page — Dark Mode](assets/screenshots/landing-en-dark.jpg)

### Reconciliation Pipeline & Anti-Fraud Controls

| 3-Stage Reconciliation Flow (Arabic RTL) | Automated Verification & Financial Controls (Dark) |
| --- | --- |
| ![Reconciliation Pipeline](assets/screenshots/pipeline-ar-light.jpg) | ![Anti-Fraud Controls](assets/screenshots/fraud-en-dark.jpg) |

### Store Owner Login & OTP Flow
![Tamam Arabic Login Screen](assets/screenshots/login-ar.png)

---

## Core Capabilities

- **Dual-Input Reconciliation:** Pairs buyer receipt screenshots arriving on WhatsApp with incoming bank/wallet SMS and Android notifications on the store's phone (or manually pasted SMS in the dashboard).
- **Exact Piaster Math:** Stores and scores every amount as integer piasters (`BigInt` / decimal strings) with zero floating-point rounding drift.
- **Anti-Fraud Guardrails:** Detects exact duplicate screenshots (`SHA-256`), cropped/re-saved duplicates (`pHash`), duplicate reference IDs, and tracks per-buyer `trustScore`.
- **Three WhatsApp Connection Modes:**
  1. `WHATSAPP_FORWARD` — Forward screenshots to Tamam's shared number (no Meta API required).
  2. `WHATSAPP_DEDICATED` — Official WhatsApp Cloud API integration with automated Egyptian Arabic replies.
  3. `WHATSAPP_COEXISTENCE` — Run Cloud API automation alongside the WhatsApp Business mobile app on the same number.
- **Operations Dashboard (`apps/web`):**
  - Bilingual (`AR` RTL / `EN` LTR) public landing page with Light & Dark themes.
  - Live proof triage queue (`/`) with 5-second polling while `WAITING` items exist.
  - Proof inspection (`/proofs/[id]`) with 300-second signed receipt URLs, candidate evidence linking, and manual EGP amount entry for unparsed SMS.
  - Manual evidence paste (`/evidence`), channel & Android device onboarding + synthetic test round-trip (`/onboarding`), and owner settings / team RBAC / monthly plan quota meters (`/settings`).

---

## Monorepo Architecture

```text
Tamam/
├── apps/
│   ├── api/                 # NestJS 11 + Prisma 7 + BullMQ + Redis + S3/R2 + Vision AI
│   │   ├── prisma/          # Schema & PostgreSQL migrations (append-only AuditLog)
│   │   └── src/             # Auth, WhatsApp, Proofs, Evidence Parsers, Matching, Replies, Billing
│   └── web/                 # Next.js 15 (App Router) + React 19 + Tailwind CSS v4
│       ├── public/          # Brand SVG logos (light & dark)
│       ├── vercel.json      # Vercel monorepo build configuration
│       └── src/             # Landing page (AR/EN, Light/Dark), Login, and Owner Dashboard
├── assets/
│   └── screenshots/         # Real rendered UI screenshots
├── package.json             # Workspace scripts
└── pnpm-workspace.yaml
```

---

## Local Development

### Prerequisites

- **Node.js** `22+`
- **pnpm** `11.24.0` (managed via `packageManager` / Corepack)
- **PostgreSQL** `14+` & **Redis** (required when running `apps/api`)

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment Variables

Copy the example files and fill in your local credentials:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Minimal `apps/web/.env.local`:

```env
API_INTERNAL_URL=http://localhost:3000
```

### 3. Run Database Migrations (for `apps/api`)

```bash
pnpm prisma:generate
pnpm prisma:migrate
```

### 4. Start Development Servers

Run the web UI on **http://localhost:3001** (works standalone for viewing `/` and `/landing` without the API running):

```bash
pnpm dev:web
```

Run the NestJS API on **http://localhost:3000** in a second terminal for full auth & dashboard functionality:

```bash
pnpm dev:api
```

---

## Deploy Frontend (`apps/web`) to Vercel

`apps/web` is pre-configured for zero-friction Vercel deployment via [`apps/web/vercel.json`](apps/web/vercel.json) and `outputFileTracingRoot` in [`apps/web/next.config.ts`](apps/web/next.config.ts).

### Steps

1. Push this repository to GitHub and import it in the [Vercel Dashboard](https://vercel.com/new).
2. Set **Root Directory** to `apps/web`.
3. *(Optional for landing-only preview; required for login & live dashboard)* Add the environment variable:
   - **`API_INTERNAL_URL`** — Base URL of your deployed `apps/api` service (e.g. `https://api.yourdomain.com`, with no trailing slash).
4. Click **Deploy**.

> **Note:** When deployed on Vercel before `API_INTERNAL_URL` is configured, SSR skips the session check immediately so the public landing page (`/`) renders with zero latency. Once `API_INTERNAL_URL` is connected, set `CORS_ORIGIN` on `apps/api` to your Vercel domain (e.g. `https://tamam.vercel.app`) so same-origin `/api/*` cookie auth and CSRF checks succeed.

---

## Verification & Quality Checks

```bash
# Web (Next.js 15)
pnpm --filter web typecheck
pnpm --filter web lint
pnpm --filter web test
pnpm --filter web build

# API (NestJS 11)
pnpm --filter api typecheck
pnpm --filter api lint
pnpm --filter api test:cov
pnpm --filter api build
```

---

## License

ISC
