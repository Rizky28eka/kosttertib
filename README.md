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

Nothing is runnable yet. Setup commands will be added here when milestone 1 in the [roadmap](docs/roadmap.md) is done.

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

**Design only.** This repository holds the problem statement, scope, architecture and folder layout. No application code has been written yet, so nothing here is runnable. Implementation follows the [roadmap](docs/roadmap.md).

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
