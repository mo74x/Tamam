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
  Matches buyer transfer screenshots (InstaPay, Vodafone Cash, Orange Cash, Etisalat Cash, WE Pay &amp; Egyptian bank transfers) against live credit alerts before orders ship.
</p>

<p align="center">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-101214?style=flat-square" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-101214?style=flat-square" />
  <img alt="NestJS 12" src="https://img.shields.io/badge/NestJS-12-101214?style=flat-square" />
  <img alt="Prisma 7" src="https://img.shields.io/badge/Prisma-7-0B7A58?style=flat-square" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-14+-101214?style=flat-square" />
  <img alt="Redis & BullMQ" src="https://img.shields.io/badge/Redis-BullMQ-0B7A58?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5%2F6-101214?style=flat-square" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind-v4-0B7A58?style=flat-square" />
</p>

---

## Table of Contents

- [Why Tamam](#why-tamam)
- [Interface Preview](#interface-preview)
- [How It Works](#how-it-works)
- [Proof Status Lifecycle](#proof-status-lifecycle)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Monorepo Structure](#monorepo-structure)
- [Data Model](#data-model)
- [API Reference](#api-reference)
- [Background Jobs](#background-jobs)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Scripts](#scripts)
- [Testing & Quality](#testing--quality)
- [Security](#security)
- [Design System](#design-system)
- [Roadmap](#roadmap)
- [License](#license)

---

## Why Tamam

Egyptian social commerce sellers on WhatsApp and Instagram rely heavily on InstaPay and mobile wallets (Vodafone Cash, Orange Cash, Etisalat Cash, WE Pay). Checking screenshots by hand against incoming bank SMS and phone notifications slows down fulfillment and leaves teams exposed to reused or edited transfer screenshots.

Tamam automates the loop end to end: it extracts transfer fields from buyer screenshots via Vision AI, parses bank and wallet notifications into exact integer piasters, checks for duplicate or tampered proofs, and sends calm Arabic replies over WhatsApp once verified.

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

## How It Works

```mermaid
flowchart LR
  Buyer["Buyer WhatsApp Receipt"] --> WA["POST /webhooks/whatsapp"]
  WA --> Q1["proof-ingest Queue"]
  Q1 --> Vision["Vision AI (Gemini primary / OpenAI fallback)"]
  Vision --> Proof["Proof Record"]

  Store["Store Android Notif / SMS / Manual Paste"] --> EV["POST /webhooks/evidence/:sellerId or /evidence"]
  EV --> Q2["evidence-ingest Queue"]
  Q2 --> Regex["Regex Parsers (vf_cash_v1, instapay_notif_v1, cib_sms_v1, nbe_sms_v1)"]
  Regex --> LLM["Quota-Capped LLM Fallback"]
  LLM --> Evidence["Evidence Record"]

  Proof --> Q3["matching Queue"]
  Evidence --> Q3
  Q3 --> Engine["Scoring + Duplicate Detector"]
  Engine --> Status["CONFIRMED / WAITING / SUSPICIOUS / UNMATCHED"]
  Status --> Q4["replies Queue"]
  Q4 --> Reply["WhatsApp Reply to Buyer + Dashboard Queue"]
```

1. **Proof Ingestion:** A buyer sends a payment screenshot over WhatsApp. Meta's webhook pushes it into `proof-ingest`, where it is hashed, stored in S3-compatible object storage, and parsed by Vision AI into a `Proof` record.
2. **Evidence Ingestion:** Bank/wallet alerts arrive from the seller's Android listener (`POST /webhooks/evidence/:sellerId`) or manual SMS paste (`POST /evidence`), pass through `evidence-ingest`, and are parsed by deterministic regex parsers first with a quota-capped LLM fallback.
3. **Matching & Fraud Checks:** The `matching` queue scores exact piaster amounts, reference IDs, timestamps within the seller's time window, and sender names while checking image hashes and previously claimed references.
4. **Notification & Triage:** Confirmed matches trigger automatic WhatsApp replies via `replies`. Unmatched proofs wait passively for delayed SMS, and flagged proofs route to the dashboard triage queue.

---

## Proof Status Lifecycle

| Status | Meaning |
| --- | --- |
| `PROCESSING` | Receipt image received and Vision AI extraction is currently running. |
| `WAITING` | Extraction succeeded, but no matching evidence has arrived yet; automatically rechecked when new evidence arrives. |
| `CONFIRMED` | Proof matched to incoming evidence (automatically by the engine or manually by a team member). |
| `SUSPICIOUS` | Duplicate image, reused reference ID, or field/amount mismatch flagged for manual review. |
| `UNMATCHED` | Waiting window timed out without receiving matching transfer evidence. |
| `REJECTED` | Explicitly rejected by an owner or moderator (optionally marked as fraud to penalize `trustScore`). |
| `SUPERSEDED` | Replaced by a newer proof upload or retry from the buyer. |

---

## Features

### Matching Engine
- Lives in `apps/api/src/matching` (`scoring`, `duplicate-detector.service`, `manual-override.service`, `matching.processor`).
- Compares amounts in exact integer piasters (`BigInt` / decimal strings) with zero floating-point rounding drift.
- Evaluates reference IDs, configurable before/after time windows, and sender names.
- Uses atomic evidence claiming so one transfer alert cannot confirm two separate proofs.

### Anti-Fraud
- Detects exact screenshot reposts via `SHA-256` hashes.
- Detects cropped or re-saved duplicates using perceptual hashing (`pHash`).
- Blocks reuse of previously claimed transfer reference numbers across orders.
- Maintains a per-customer `trustScore` adjusted by confirmations and fraud rejections.

### WhatsApp Connection Modes

| `ChannelType` | Description |
| --- | --- |
| `WHATSAPP_FORWARD` | Buyers send screenshots to your existing chat and you forward them to Tamam's number — no Meta Cloud API setup required. |
| `WHATSAPP_DEDICATED` | Connects a dedicated Meta WhatsApp Cloud API number (`phoneNumberId`, `wabaId`, encrypted token) for automated inbound ingestion and replies. |
| `WHATSAPP_COEXISTENCE` | Runs Cloud API automation alongside the WhatsApp Business mobile app on the same business number. |

### Evidence Sources & Parsers
- **Supported `EvidenceSource` values:** `ANDROID_NOTIF`, `SMS_FORWARD`, `MANUAL_PASTE`, `EMAIL`.
- **Deterministic Egyptian regex parsers (9 rails):** `instapay_notif_v1`, `vf_cash_v1`, `orange_cash_v1`, `etisalat_cash_v1`, `we_pay_v1`, `cib_sms_v1`, `nbe_sms_v1`, `banquemisr_sms_v1`, and `qnb_sms_v1`.
- **LLM Fallback:** Invoked when regex parsers cannot extract fields, bounded by each seller's monthly plan quota.
- **Corpus Evaluation:** `pnpm --filter api eval:corpus` runs a 36-fixture Egyptian SMS corpus across all 9 parsers (32 credits + 4 non-credit debit/OTP guards).

### Owner Dashboard (`apps/web`)
- `/` — Public bilingual landing page for guests; live daily Cairo KPI summary, connected device heartbeat indicators, status filter tabs, Cairo date-range filter, 1-click UTF-8 CSV export, cursor pagination, and 5-second polling while `WAITING` items exist for signed-in users.
- `/landing` — Direct preview route for the public landing page even while signed in.
- `/login` — Store signup, 6-digit OTP request/verify, and multi-seller workspace selector (`selectionToken`).
- `/proofs/[id]` — Proof triage view with 300-second signed receipt URL (and on-error refresh), extracted fields, buyer `trustScore` meter, unclaimed candidate evidence linking, manual EGP-to-piasters entry for unparsed SMS, and confirm/reject actions.
- `/evidence` — Manual SMS/notification paste form (`POST /api/evidence`) and filterable evidence log.
- `/onboarding` — WhatsApp channel setup (`OWNER`), Android device registration with one-time token reveal, scannable QR pairing card & downloadable JSON preset (`OWNER`), and synthetic test round-trip trigger.
- `/settings` — Match windows, debounce, retention days (`7–90`), Egyptian Arabic reply templates, evidence secret rotation, team management, monthly plan usage meters, and append-only audit log viewer (`OWNER`).
- Supports shared Light/Dark themes and Arabic (`RTL`) / English (`LTR`) switching across the landing page, `/login`, and authenticated dashboard.

### Bilingual Landing Page
- Full Arabic (`RTL`) and English (`LTR`) copy with a header toggle (`?lang=ar|en` supported and persisted in `localStorage`).
- Light and Dark themes (`?theme=light|dark` supported and persisted in `localStorage`).
- Interactive 3-scenario reconciliation preview (`Instant match`, `Duplicate caught`, `Awaiting bank SMS`), animated transparent Tamam logo backdrop, and 3-stage pipeline diagram.

### Team Roles

| Role | Permissions |
| --- | --- |
| `OWNER` | Full access: triage proofs, paste manual evidence, run synthetic test round-trip, view devices, manage WhatsApp channels, register/delete devices, rotate evidence secret, update settings/templates, manage team, and view billing usage. |
| `MODERATOR` | Operational access: view daily queue/summary, inspect proofs, confirm/reject proofs, view/paste evidence, view devices, and run synthetic test round-trip. |

### Plans & Quotas

| `PlanTier` | Monthly Proofs | Vision Calls | LLM Fallback Calls | Template Alerts |
| --- | ---: | ---: | ---: | ---: |
| `STARTER` | 300 | 450 | 150 | 300 |
| `GROWTH` | 1,500 | 2,400 | 800 | 1,600 |
| `PRO` | 6,000 | 9,000 | 3,000 | 6,000 |

- An audit warning is logged when monthly `proofCount` reaches 80% of the plan limit, and an owner WhatsApp alert is queued when the monthly proof cap is reached.

### Operations
- Automated offline device detection cron (`device-offline-check`) running every 5 minutes.
- Automated media/record retention purge (`daily-retention-purge`) running daily at `03:00` `Africa/Cairo`.
- Append-only `AuditLog` table protected at the PostgreSQL privilege level (`REVOKE UPDATE, DELETE ON "AuditLog" FROM PUBLIC`).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend (`apps/api`)** | NestJS 12, TypeScript 6, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL 14+, Redis & BullMQ, `@nestjs/schedule`, `@nestjs/throttler`, AWS S3 SDK (S3 / Cloudflare R2 / MinIO), `@google/genai`, `openai`, `sharp`, `zod`, `jose`, `luxon`, `oxlint`, Vitest |
| **Frontend (`apps/web`)** | Next.js 15 (App Router), React 19, Tailwind CSS v4, TypeScript 5, `lucide-react`, `qrcode`, Cairo Google Font, Vitest |
| **Android Companion (`apps/android`)** | Kotlin, Android `NotificationListenerService`, `WorkManager` (15-min heartbeat), `EncryptedSharedPreferences`, `OkHttp`, Gradle (Kotlin DSL) |

---

## Monorepo Structure

```text
Tamam/
├── apps/
│   ├── android/                     # Kotlin NotificationListener + Heartbeat companion app
│   │   ├── app/src/main/java/com/tamam/companion/
│   │   └── README.md                # Android Studio setup & QR/JSON pairing guide
│   ├── api/
│   │   ├── prisma/                  # Prisma schema and PostgreSQL migrations
│   │   ├── scripts/
│   │   │   └── eval-corpus.ts       # 36-fixture Egyptian SMS parser accuracy evaluator
│   │   ├── src/
│   │   │   ├── ai/                  # Vision extraction (Gemini primary / OpenAI fallback)
│   │   │   ├── auth/                # Signup, OTP login, sessions, RBAC guards
│   │   │   ├── billing/             # Plan tiers, monthly quotas & usage alerts
│   │   │   ├── channels/            # WhatsApp Cloud API webhooks & sender
│   │   │   ├── common/              # Crypto helpers, logging & shared utilities
│   │   │   ├── dashboard/           # Queue, triage, evidence paste & daily summary
│   │   │   ├── devices/             # Android device registration, heartbeat & monitor
│   │   │   ├── evidence/            # SMS/notif ingestion, regex parsers & LLM fallback
│   │   │   ├── matching/            # Scoring, duplicate detection & manual override
│   │   │   ├── prisma/              # Prisma 7 service & module
│   │   │   ├── proofs/              # Proof ingestion & image hashing
│   │   │   ├── redis/               # Redis client module
│   │   │   ├── replies/             # Egyptian Arabic reply templates & dispatcher
│   │   │   ├── retention/           # Daily retention purge cron
│   │   │   ├── sellers/             # Seller settings, channels, secrets & team CRUD
│   │   │   └── storage/             # S3/R2/MinIO storage & 300s signed URLs
│   │   └── test/                    # E2E test suite
│   └── web/
│       ├── public/                  # Tamam light & dark brand SVG assets
│       └── src/
│           ├── app/
│           │   ├── (auth)/login/    # Signup, OTP verification & seller picker
│           │   ├── (dashboard)/     # Protected dashboard routes (proofs, evidence, onboarding, settings)
│           │   └── landing/         # Public landing preview route
│           ├── components/
│           │   └── landing/         # Bilingual landing page & interactive hero reconciler
│           └── lib/                 # api.ts, api-server.ts, format.ts, types.ts
├── assets/
│   └── screenshots/                 # Rendered UI screenshots
├── package.json
└── pnpm-workspace.yaml
```

---

## Data Model

| Model | Purpose |
| --- | --- |
| `Seller` | Merchant account storing plan tier, matching windows, debounce, retention days, reply templates, and hashed evidence secret. |
| `TeamMember` | Seller staff account linked by Egyptian phone number with `OWNER` or `MODERATOR` role. |
| `Channel` | Configured WhatsApp integration (`WHATSAPP_FORWARD`, `WHATSAPP_DEDICATED`, `WHATSAPP_COEXISTENCE`) and encrypted credentials. |
| `Device` | Registered Android alert-forwarding device with hashed token, `lastHeartbeatAt`, and offline alert tracking. |
| `Customer` | Buyer identity per seller identified by phone number with display name and cumulative `trustScore`. |
| `Proof` | Buyer payment screenshot record containing storage keys, hashes, Vision-extracted fields, and `ProofStatus`. |
| `Evidence` | Incoming credit alert (Android notification, SMS forward, manual paste, or email) with parsed piaster amount, reference, and claim link. |
| `UsageRecord` | Monthly billing counter per seller (`monthKey`) tracking proofs, Vision calls, LLM fallback calls, and template alerts. |
| `Match` | Confirmed link between a `Proof` and an `Evidence` record with score, decision actor (`SYSTEM`, `OWNER`, `MODERATOR`), and note. |
| `AuditLog` | Append-only financial and security audit trail (`UPDATE` and `DELETE` revoked from `PUBLIC`). |

---

## API Reference

API routes are unprefixed on the NestJS server (`http://localhost:3000`). Browser requests from `apps/web` route through Next.js rewrites at `/api/*` using the `tamam_session` `HttpOnly` cookie.

### Authentication

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Service status metadata (`{ service: "tamam-api", status: "ok" }`). |
| `GET` | `/health` | Public | Live PostgreSQL & Redis readiness probe (`200` ok / `503` degraded). |
| `POST` | `/auth/signup` | Public (throttled) | Register a new seller store and owner, and send initial OTP. |
| `POST` | `/auth/otp/request` | Public (throttled) | Request a 6-digit login OTP for an Egyptian mobile number. |
| `POST` | `/auth/otp/verify` | Public (throttled) | Verify OTP (or complete multi-seller `selectionToken` choice) and set `tamam_session`. |
| `GET` | `/auth/me` | Session | Return current authenticated team member and seller profile. |
| `POST` | `/auth/logout` | Session | Invalidate current session and clear `tamam_session`. |

### Dashboard & Triage

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/summary/daily` | Session | Today's Cairo-timezone proof counts, confirmed EGP total (piasters), and device health. |
| `GET` | `/proofs` | Session | Cursor-paginated proof queue with optional `?status=`, `?from=`, `?to=`, `?cursor=`, `?limit=` filters. |
| `GET` | `/proofs/export.csv` | Session | Download UTF-8 BOM CSV export of proofs with optional `?status=`, `?from=`, `?to=` filters. |
| `GET` | `/proofs/:id` | Session | Full proof detail, 300s signed image URL, match info, and candidate unclaimed evidence. |
| `POST` | `/proofs/:id/confirm` | `OWNER`, `MODERATOR` | Manually confirm a proof, optionally linking `evidenceId` and setting `manualAmountPiasters`. |
| `POST` | `/proofs/:id/reject` | `OWNER`, `MODERATOR` | Reject a proof with optional `isFraud` flag and reviewer note. |
| `GET` | `/evidence` | Session | Cursor-paginated evidence list with optional `?claimed=true\|false`. |
| `POST` | `/evidence` | `OWNER`, `MODERATOR` | Ingest and parse manually pasted bank/wallet SMS text. |
| `GET` | `/audit-logs` | `OWNER` | Cursor-paginated append-only audit trail with optional `?entityType=`, `?cursor=`, `?limit=` filters. |

### Seller Setup, Channels, Devices, Team & Billing

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` / `PATCH` | `/settings` | `OWNER` | Read or update store name, time windows, debounce, retention days, and Arabic reply templates. |
| `GET` / `POST` | `/channels` | `OWNER` | List configured WhatsApp channels or verify and connect a new channel. |
| `DELETE` | `/channels/:id` | `OWNER` | Remove a configured WhatsApp channel. |
| `POST` | `/sellers/evidence-secret/rotate` | `OWNER` | Rotate and return a one-time legacy evidence webhook secret. |
| `GET` / `POST` | `/team` | `OWNER` | List active team members or add/reactivate a team member. |
| `DELETE` | `/team/:memberId` | `OWNER` | Deactivate a team member (blocks self-deactivation and removing the last owner). |
| `POST` | `/sellers/test-roundtrip` | `OWNER`, `MODERATOR` | Create a synthetic `100.00 EGP` proof + evidence pair and enqueue it for matching. |
| `GET` | `/devices` | `OWNER`, `MODERATOR` | List registered Android listener devices and heartbeat status. |
| `POST` | `/devices/register` | `OWNER` | Register a new Android device and return its one-time device token. |
| `DELETE` | `/devices/:id` | `OWNER` | Revoke/delete a registered device. |
| `POST` | `/devices/:sellerId/heartbeat` | Device token | Report device heartbeat from the store's Android listener app. |
| `GET` | `/billing/usage` | `OWNER` | Return current month plan usage counters and quota limits. |

### Inbound Webhooks

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` / `POST` | `/webhooks/whatsapp` | Meta verify / `X-Hub-Signature-256` | Meta webhook verification challenge and inbound WhatsApp messages/media. |
| `POST` | `/webhooks/evidence/:sellerId` | Device token or legacy secret | Ingest incoming Android notification or SMS evidence payloads. |

---

## Background Jobs

| Type | Name | Schedule / Role |
| --- | --- | --- |
| Queue | `proof-ingest` | Downloads inbound WhatsApp receipt images, hashes (`SHA-256` / `pHash`), uploads to S3, and runs Vision AI extraction. |
| Queue | `evidence-ingest` | Deduplicates inbound bank/wallet alerts and runs Egyptian regex parsers + quota-capped LLM fallback. |
| Queue | `matching` | Scores `Proof` against unclaimed `Evidence`, checks fraud rules, and commits `CONFIRMED`, `WAITING`, or `SUSPICIOUS`. |
| Queue | `replies` | Dispatches Egyptian Arabic WhatsApp replies to buyers and quota/offline alerts to store owners. |
| Cron | `device-offline-check` | Runs every 5 minutes (`*/5 * * * *`) to detect stale Android device heartbeats and alert the owner. |
| Cron | `daily-retention-purge` | Runs daily at `03:00` `Africa/Cairo` to purge expired receipt media per each seller's `retentionDays`. |

---

## Getting Started

### Prerequisites

- **Node.js** `22+`
- **pnpm** `11.24.0` (enable via `corepack enable`)
- **PostgreSQL** `14+`
- **Redis**
- **S3-compatible object storage** (e.g. local **MinIO**, AWS S3, or Cloudflare R2)
- **Gemini API key** and/or **OpenAI API key** for receipt Vision AI & LLM fallback
- **Meta WhatsApp app** credentials for live WhatsApp Cloud API webhooks

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Copy Environment Files

**macOS / Linux (Bash):**

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

**Windows (PowerShell):**

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env.local
```

### 3. Start Local Infrastructure (Docker Compose)

Spin up PostgreSQL 17, Redis 7 (`appendonly` + `noeviction`), and MinIO (with automatic `tamam-proofs` bucket creation):

```bash
docker compose up -d
```

### 4. Generate Security Secrets

Generate 32-byte hex keys for `TOKEN_ENCRYPTION_KEY` and `JWT_SECRET` in `apps/api/.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 5. Generate Prisma Client & Run Migrations

```bash
pnpm prisma:generate
pnpm prisma:migrate
```

### 6. Start the Apps

Start the NestJS API on **http://localhost:3000**:

```bash
pnpm dev:api
```

Start the Next.js web app on **http://localhost:3001** in a second terminal:

```bash
pnpm dev:web
```

> **Note:** The public landing page at `/` and `/landing` renders standalone even when `apps/api` is stopped. Signed-in dashboard routes (`/`, `/proofs/[id]`, `/evidence`, `/onboarding`, `/settings`) and `/login` require the API, PostgreSQL, and Redis to be running.

### 7. WhatsApp Webhook Configuration

Point your Meta WhatsApp app webhook callback URL to `<your-api-url>/webhooks/whatsapp` using the same verify token configured in `META_WEBHOOK_VERIFY_TOKEN` and app secret in `META_APP_SECRET`.

---

## Environment Variables

### Backend (`apps/api/.env`)

| Variable | Required | Description |
| --- | :---: | --- |
| `PORT` | No | HTTP listen port (default `3000`). |
| `CORS_ORIGIN` | Yes | Allowed web origin for CORS and CSRF `Origin` validation (default `http://localhost:3001`). |
| `WEB_APP_URL` | Yes | Public URL of the web dashboard used in links and notifications. |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `REDIS_URL` | Yes | Redis connection string for BullMQ queues and session/OTP state. |
| `OBSERVE_APP_KEY` | No | Optional NestJS Observe telemetry key. |
| `OBSERVE_APP_SECRET` | No | Optional NestJS Observe telemetry secret. |
| `S3_BUCKET` | Yes | Object storage bucket name for receipt images (default `tamam-proofs`). |
| `S3_REGION` | Yes | S3 region (use `auto` for Cloudflare R2 / MinIO). |
| `S3_ENDPOINT` | No | Custom S3 endpoint (e.g. `http://localhost:9000` for MinIO or R2 endpoint). |
| `S3_FORCE_PATH_STYLE` | No | Set `true` for local MinIO path-style addressing. |
| `S3_ACCESS_KEY_ID` | Yes | Object storage access key ID. |
| `S3_SECRET_ACCESS_KEY` | Yes | Object storage secret access key. |
| `GEMINI_API_KEY` | Yes* | Google Gemini API key (*required when `VISION_PRIMARY=gemini` or as fallback). |
| `GEMINI_VISION_MODEL` | No | Gemini model ID (default `gemini-3.5-flash-lite`). |
| `GEMINI_VISION_COST_MICRO_USD` | No | Estimated micro-USD cost per Gemini call for usage tracking (`500`). |
| `OPENAI_API_KEY` | Yes* | OpenAI API key (*required when `VISION_PRIMARY=openai` or as fallback). |
| `OPENAI_VISION_MODEL` | No | OpenAI model ID (default `gpt-5-nano`). |
| `OPENAI_VISION_COST_MICRO_USD` | No | Estimated micro-USD cost per OpenAI call (`1500`). |
| `VISION_PRIMARY` | No | Primary Vision AI provider: `gemini` (default) or `openai`. |
| `META_APP_SECRET` | Yes | Meta App Secret used to verify `X-Hub-Signature-256` on WhatsApp webhooks. |
| `META_WEBHOOK_VERIFY_TOKEN` | Yes | Shared token verified during Meta webhook handshake (`GET /webhooks/whatsapp`). |
| `TAMAM_ALERT_PHONE_NUMBER_ID` | Yes | Tamam WhatsApp Phone Number ID used for OTPs, owner alerts, and `WHATSAPP_FORWARD`. |
| `TAMAM_ALERT_ACCESS_TOKEN` | Yes | Meta permanent access token for `TAMAM_ALERT_PHONE_NUMBER_ID`. |
| `TAMAM_ALERT_BACKUP_PHONE_NUMBER_ID` | No | Optional backup WhatsApp Phone Number ID for failover alerts. |
| `TAMAM_ALERT_BACKUP_ACCESS_TOKEN` | No | Optional backup Meta permanent access token. |
| `TOKEN_ENCRYPTION_KEY` | Yes | 64-character hex string (32 bytes) used to encrypt stored channel tokens. |
| `JWT_SECRET` | Yes | Secret key used to sign session tokens (`tamam_session`). |

### Frontend (`apps/web/.env.local`)

| Variable | Required | Description |
| --- | :---: | --- |
| `API_INTERNAL_URL` | Yes | Base URL of `apps/api` used by SSR cookie forwarding and `/api/:path*` rewrites (default `http://localhost:3000`). |

---

## Scripts

### Root Workspace (`package.json`)

| Script | Command | Description |
| --- | --- | --- |
| `pnpm dev:api` | `pnpm --filter api start:dev` | Start NestJS API in watch mode with `.env`. |
| `pnpm dev:web` | `pnpm --filter web dev` | Start Next.js web app on port `3001`. |
| `pnpm build` | `pnpm -r build` | Build all workspace apps. |
| `pnpm lint` | `pnpm -r lint` | Run linters across all workspace apps. |
| `pnpm test` | `pnpm -r test` | Run unit tests across all workspace apps. |
| `pnpm format` | `pnpm -r format` | Format source files with Prettier across workspaces. |
| `pnpm prisma:generate` | `pnpm --filter api prisma:generate` | Generate Prisma 7 client. |
| `pnpm prisma:migrate` | `pnpm --filter api prisma:migrate` | Run Prisma PostgreSQL migrations. |

### API (`apps/api/package.json`)

| Script | Description |
| --- | --- |
| `pnpm --filter api start:dev` | Start NestJS API in watch mode. |
| `pnpm --filter api start:prod` | Run compiled production build (`node dist/main.js`). |
| `pnpm --filter api typecheck` | Run `tsc --noEmit`. |
| `pnpm --filter api lint` | Run type-aware `oxlint` over `src/` and `test/`. |
| `pnpm --filter api test` | Run Vitest unit suite. |
| `pnpm --filter api test:cov` | Run Vitest unit suite with V8 coverage. |
| `pnpm --filter api test:e2e` | Run E2E suite via `vitest.config.e2e.ts`. |
| `pnpm --filter api eval:corpus` | Evaluate regex/LLM parsers against the 24-fixture SMS corpus. |
| `pnpm --filter api prisma:generate` | Generate Prisma client using `prisma7.config.ts`. |
| `pnpm --filter api prisma:migrate` | Apply Prisma migrations using `prisma7.config.ts`. |

### Web (`apps/web/package.json`)

| Script | Description |
| --- | --- |
| `pnpm --filter web dev` | Start Next.js dev server on port `3001`. |
| `pnpm --filter web build` | Build Next.js production bundle. |
| `pnpm --filter web start` | Start built Next.js production server on port `3001`. |
| `pnpm --filter web typecheck` | Run `tsc --noEmit`. |
| `pnpm --filter web lint` | Run `next lint`. |
| `pnpm --filter web test` | Run Vitest unit tests. |
| `pnpm --filter web format` | Format `src/**/*.{ts,tsx,css}` with Prettier. |

---

## Testing & Quality

```bash
# Backend checks
pnpm --filter api typecheck
pnpm --filter api lint
pnpm --filter api test:cov
pnpm --filter api eval:corpus
pnpm --filter api build

# Backend E2E (requires running PostgreSQL, Redis & MinIO)
pnpm --filter api test:e2e

# Frontend checks
pnpm --filter web typecheck
pnpm --filter web lint
pnpm --filter web test
pnpm --filter web build
```

---

## Security

- **Session Cookies:** Authentication issues an `HttpOnly`, `SameSite=Lax` `tamam_session` cookie (marked `Secure` in production) with a 7-day lifetime.
- **CSRF Origin Check:** `SessionGuard` rejects mutating cookie-authenticated requests whose `Origin` header does not match `CORS_ORIGIN`.
- **Rate Limiting:** Auth endpoints (`/auth/signup`, `/auth/otp/request`, `/auth/otp/verify`) are throttled to 15 requests per minute.
- **Webhook Verification:** Inbound WhatsApp webhooks require valid `X-Hub-Signature-256` signatures computed over the raw request body using `META_APP_SECRET`.
- **Encryption & Hashing:** WhatsApp channel tokens are encrypted at rest with `TOKEN_ENCRYPTION_KEY`; Android device tokens and legacy evidence secrets are stored as `SHA-256` hashes and revealed only once on creation/rotation.
- **Private Media & Retention:** Receipt images are never publicly readable and are served exclusively via 300-second signed object-storage URLs, purged automatically based on each seller's `retentionDays` (`7–90` days).

---

## Design System

- **Typography & Direction:** Arabic-first `RTL` layout powered by the `Cairo` variable Google Font, with seamless switching to `LTR` English on the landing page.
- **Color Palette (No Violet/Lavender):**
  - Light theme: warm paper canvas `#F6F6F3`, crisp ink `#101214`, emerald `#0B7A58`, amber `#9A4F06`, crimson `#B42318`.
  - Dark theme: deep obsidian canvas `#0B0D10`, emerald `#52D1A8`, paired with calibrated status contrast.
- **UI Discipline:** `tabular-nums` alignment on every EGP amount, reference ID, and timestamp; `44px` minimum touch targets; and `@media (prefers-reduced-motion: reduce)` support across all transitions and animations.

---

## Roadmap

- Complete the full-stack E2E integration suite (`apps/api/test`) against live PostgreSQL, Redis, and MinIO.
- Complete production sign-off of live Vision AI screenshot extraction and live WhatsApp Cloud API sandbox verification.

---

## License

ISC
