<div align="right">

**English** · [Bahasa Indonesia](README.id.md)

</div>

# KostTertib

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white) ![tRPC](https://img.shields.io/badge/tRPC-398CCB?style=flat-square&logo=trpc&logoColor=white) ![Drizzle](https://img.shields.io/badge/Drizzle-C5F74F?style=flat-square&logo=drizzle&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white) ![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat-square&logo=react&logoColor=white) ![Gemini API](https://img.shields.io/badge/Gemini_API-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)

**KostTertib** — Rooms, bills, complaints and tenant communication for boarding houses in one app.

> Bolo Digital · Web and mobile · Private repository, design stage

## Table of contents

- [Problem](#problem)
- [Users](#users)
- [Features](#features)
- [AI features](#ai-features)
- [Roles and access](#roles-and-access)
- [Third-party integrations](#third-party-integrations)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Roadmap](#roadmap)
- [Status](#status)
- [Repository structure](#repository-structure)
- [Author](#author)

## Problem

Boarding-house owners track tenants, due dates and deposits in notebooks or chats. Tenants pay late without reminders, repair complaints get lost in conversations and contracts and deposits are unclear when someone moves out.

**Why this matters now.** The problem is real today; the detailed reasoning is in [docs/masalah.md](docs/masalah.md) (Indonesian).

## Users

| Role | What they do |
|---|---|
| Owner | sees occupancy, income and arrears |
| Manager | manages rooms, bills and complaints |
| Technician/caretaker | handles repair tickets |
| Tenant | pays, reports and reads announcements |

## Features

**Core**

- Rooms, types, prices, facilities and status
- Tenants, contracts and deposits
- Automatic monthly bills (rent, power, water, internet)
- Payments with proof and automatic matching
- Complaint and maintenance tickets with status
- Announcements and house rules

**Professional**

- Multiple properties and floors with room layouts
- Digital contracts with signatures and auto-renewal
- Configurable penalty and waiver rules with approval
- Per-room power and water meter readings for variable billing
- Expense tracking and profit per room
- Move-in and move-out checklists with photos
- Waiting list and room reservation with a deposit

**Modern**

- QRIS and virtual-account payment with automatic matching
- Guided tenant chat and scheduled WhatsApp announcements
- A shareable public page of vacant rooms

**In every app:** onboarding with demo data, installable PWA, notification centre, global search and command palette, import and export, readable audit trail, bilingual UI with light and dark themes, public API and webhooks, subscription plans, user data rights under Indonesia's PDP Law, and a status page. Tiers and details: [docs/fitur.md](docs/fitur.md) (Indonesian).

## AI features

- Collection message drafts approved by the manager before sending.
- Complaint category and urgency from free text and photos.
- Monthly summaries of occupancy, arrears and recurring complaints.

**Guardrail.** AI does not decide fines, evictions or bill changes. All decisions about tenants are made by the manager.

AI features use the Gemini API **free tier** only. See [docs/ai.md](docs/ai.md) for limits, fallbacks and data privacy.

## Web and mobile

The stack is chosen for this app's needs, not shared across all apps. It has a web app **and** a mobile app (React Native (Expo)) on the same API.

| Layer | Technology |
|---|---|
| Web + API | Next.js 16 + tRPC + Drizzle (satu proyek) |
| Database | PostgreSQL 17 |
| Tugas terjadwal | pg-boss (di PostgreSQL) |
| Mobile | React Native (Expo) |
| Pembayaran | Midtrans (QRIS, virtual account) |

Why this stack, mobile scope and offline behaviour: [docs/stack.md](docs/stack.md) and [docs/mobile.md](docs/mobile.md) (Indonesian). Step-by-step build plan: [docs/implementasi.md](docs/implementasi.md).

## Roles and access

Role-based access control with 5 roles: the server checks the role on every request, and each role only sees its own data.

- **Owner**
- **Manager**
- **Technician**
- **Tenant**
- **Prospect**

The full permission matrix is in [docs/peran.md](docs/peran.md) (Indonesian).

## Third-party integrations

Every integration sits behind an adapter, uses a sandbox or free tier during development and can be switched off by configuration.

| Service | Used for |
|---|---|
| WhatsApp Business Cloud API | Reminders and notifications to customers |
| Midtrans (sandbox) | Online payments: QRIS, virtual account, e-wallet |
| Xendit (sandbox) | Alternative payments and disbursements |
| SMTP / Resend | Verification, password reset and report emails |
| Cloudflare R2 / S3 | Private photo and document storage with signed URLs |
| Firebase Cloud Messaging | Push notifications to the mobile app |

Details and failure handling: [docs/integrasi.md](docs/integrasi.md) (Indonesian).

## Architecture

```mermaid
flowchart LR
    M["Expo"] -- "REST / WebSocket" --> A["Next.js + tRPC"]
    W["Next.js"] -- "REST / WebSocket" --> A
    A --> DB[("PostgreSQL + pg-boss")]
    A --> X0["Midtrans"]
    A --> X1["WhatsApp / FCM"]
    A -- "fitur AI" --> G["Gemini API<br/>tier gratis"]
```

## Tech stack

| Layer | Technology |
|---|---|
| Web + API | Next.js 16 + tRPC + Drizzle (satu proyek) |
| Database | PostgreSQL 17 |
| Tugas terjadwal | pg-boss (di PostgreSQL) |
| Mobile | React Native (Expo) |
| Pembayaran | Midtrans (QRIS, virtual account) |
| AI | Google Gemini API (free tier) |

## Getting started

Requires Node 22+, pnpm and a local PostgreSQL (no Docker). Tested with PostgreSQL 16 locally; CI uses 17.

```bash
createdb kosttertib_dev && createdb kosttertib_test
cp .env.example .env            # fill DATABASE_URL and AUTH_SECRET (openssl rand -hex 32)
pnpm install
pnpm --filter @kosttertib/web db:migrate
pnpm --filter @kosttertib/web db:seed   # fictional demo data
pnpm dev                                # web + API on http://localhost:3000
pnpm --filter @kosttertib/web worker    # scheduled monthly invoices (pg-boss)
pnpm check && pnpm test && pnpm build   # lint/format/types, tests, web build
```

Demo accounts after seeding (password: `SEED_PASSWORD`, default `demo12345`; local demo data only): `pemilik@`, `pengelola@`, `teknisi@`, `penghuni1@`, `penghuni2@`, `calon@demo.kosttertib.test`.

Mobile: `cd mobile && EXPO_PUBLIC_API_URL=http://<your-LAN-IP>:3000 npx expo start`.

## Configuration

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL |
| `MIDTRANS_SERVER_KEY` | Kunci server sandbox |
| `AUTH_SECRET` | Session/token signing key |
| `GEMINI_API_KEY` | Google AI Studio key (free tier) |
| `GEMINI_MODEL` | Model name |
| `AI_ENABLED` | Set `false` to run without any AI call |

## Roadmap

The plan has milestones; each ends with something that can be used and tested. See [docs/roadmap.md](docs/roadmap.md).

## Status

**MVP core implemented (phases 0-2 of [docs/implementasi.md](docs/implementasi.md)), partly verified.** Details of what is and is not proven:

Proven by repeatable tests (`pnpm test`: shared 5, web 179, mobile 28; `pnpm check`, `pnpm build` and mobile `npx tsc --noEmit` pass locally):

- Config validation, schema and migrations (up, full down, up again), append-only audit log enforced by DB triggers.
- Auth: login, refresh-token rotation, expiry, lockout after 5 failed attempts, password change and reset.
- RBAC: every cell of the permission matrix (20 actions x 5 roles) is one test; tenants only see their own data, technicians only assigned tickets, prospects only vacant rooms, organisations are isolated.
- Rooms, tenants, contracts and deposit, monthly invoices (created exactly once per room per month even when the job runs twice or concurrently), manual payments with proof and confirmation, tickets, announcements.
- Mobile session logic (restore after reopening, token rotation, logout) and theme logic; launch flow (splash, onboarding once, sign-in, home), auth/onboarding screens (component tests with a stubbed renderer), password strength and accent contrast.

Added after the MVP (API and tests only, no web or mobile screens yet): late fees with owner-approved waivers, meter-based electricity/water billing, expenses and profit per room, and integration adapters with fakes and kill switches (WhatsApp reminders, Midtrans QRIS webhook with signature check and idempotency). Real WhatsApp/Midtrans calls were never made.

Not done or not verified:

- Web UI pages exist but are not covered by browser (Playwright) tests; only the HTTP/API layer is tested. UI was smoke-tested only by starting the server (login page renders, protected routes redirect).
- Mobile screens (invoices, create ticket with photo) compile, type-check and bundle with Metro (`expo export`), and the new splash, onboarding and sign-in/register screens (T3.1a/b) have component and flow tests, but **none were run** on a simulator or device. Room-code login and OTP screens exist but are not connected to the server. QRIS payment, offline mode and push notifications are not implemented.
- No OpenAPI contract (T1.5): clients share types from the tRPC router instead (open question in the plan).
- CI workflow is written; see the plan for whether a run was observed.
- No real Midtrans, WhatsApp, email, object storage or AI integration; uploads go to local disk. Payment "auto matching" only flags amount-equals-balance; a manager still confirms.
- Monthly job schedule is registered in pg-boss but was not observed firing on the 1st of a month.

## Repository structure

```text
.
├── web/        Next.js + tRPC: web dan server
├── mobile/     Expo: aplikasi penghuni dan pengelola
├── packages/shared/ Tipe dan validasi bersama
├── docs/       Documents
└── .env.example
```

More detail (in Indonesian): [Problem](docs/masalah.md) · [Features](docs/fitur.md) · [Architecture](docs/arsitektur.md) · [AI](docs/ai.md) · [Roadmap](docs/roadmap.md)

## Author

**Rizky Eka Haryadi**  
[GitHub](https://github.com/Rizky28eka) · [LinkedIn](https://www.linkedin.com/in/rizky28eka/) · [Portfolio](https://heyeka.io)
