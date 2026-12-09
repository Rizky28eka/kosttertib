<div align="right">

**English** · [Bahasa Indonesia](README.id.md)

</div>

# KostTertib

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white) ![tRPC](https://img.shields.io/badge/tRPC-398CCB?style=flat-square&logo=trpc&logoColor=white) ![Drizzle](https://img.shields.io/badge/Drizzle-C5F74F?style=flat-square&logo=drizzle&logoColor=black) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white) ![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat-square&logo=react&logoColor=white) [![CI](https://github.com/Rizky28eka/kosttertib/actions/workflows/ci.yml/badge.svg)](https://github.com/Rizky28eka/kosttertib/actions/workflows/ci.yml)

**KostTertib** is a boarding-house management app for owners and managers: rooms, tenants, contracts, bills, payments and complaints in one place.

> Bolo Digital · Web is online for **trial use** · Mobile app not released

![KostTertib tenant app on a phone](docs/images/mockup.jpg)

*Phone mockup by [Mockuuups Studio](https://mockuuups.studio).*

## Links

| | |
|---|---|
| App | https://kosttertib.hellobolo.id |
| Register | https://kosttertib.hellobolo.id/register |
| Service status | https://kosttertib.hellobolo.id/status |
| Plan and progress | [docs/implementasi.md](docs/implementasi.md) |
| Deployment | [deploy/README.md](deploy/README.md) |
| Security | [docs/keamanan.md](docs/keamanan.md) |

## Available on the web

- Rooms, multiple properties and floor plans
- Tenants, contracts, deposits, and digital contracts with auto-renewal
- Automatic monthly invoices, utility meters, late fees and waivers
- Payments with proof upload and manager confirmation
- Expenses and profit per room
- Photo complaint tickets, announcements and house rules
- Move-in and move-out handover with deposit deductions
- Room booking with down payment, waiting list and public vacancy page
- Five access roles and an audit log
- Personal data export and deletion
- Password reset by email (active once SMTP is configured)

## Screenshots

Captured from the real web app against a locally seeded database, using fictional demo data (Kos Melati Demo).

| Sign in | Overview | Rooms |
|---|---|---|
| ![Sign in](docs/screenshots/00-masuk.jpg) | ![Overview](docs/screenshots/01-dasbor.jpg) | ![Rooms](docs/screenshots/02-kamar.jpg) |

| Tenants | Invoices | Payments |
|---|---|---|
| ![Tenants](docs/screenshots/03-penghuni.jpg) | ![Invoices](docs/screenshots/04-tagihan.jpg) | ![Payments](docs/screenshots/05-pembayaran.jpg) |

| Finance | Complaint tickets | Contracts |
|---|---|---|
| ![Finance](docs/screenshots/06-keuangan.jpg) | ![Complaint tickets](docs/screenshots/07-keluhan.jpg) | ![Contracts](docs/screenshots/08-kontrak.jpg) |

| Utility meters | Public vacancy page | |
|---|---|---|
| ![Utility meters](docs/screenshots/09-meter.jpg) | ![Public vacancy page](docs/screenshots/10-halaman-publik.jpg) | |

## Mobile app screenshots

The tenant app (Expo, React Native), run in the iOS Simulator against a locally seeded server with fictional demo data. The app is **not released** yet.

| Sign in | Home | Bills |
|---|---|---|
| ![Sign in](docs/images/m-sign-in.jpg) | ![Home](docs/images/m-home.jpg) | ![Bills](docs/images/m-invoices.jpg) |

| Complaints | Home, dark theme | Notifications, dark theme |
|---|---|---|
| ![Complaints](docs/images/m-tickets.jpg) | ![Home, dark theme](docs/images/m-home-dark.jpg) | ![Notifications, dark theme](docs/images/m-notifications-dark.jpg) |

## Not available yet

- QRIS/virtual account payments, WhatsApp, push notifications and AI features
- Notification centre, global search, import/export, public API, subscription plans, second language
- Email verification at sign-up; Google/Apple sign-in on devices
- Object storage for files
- The mobile app is not released and recent features have no mobile screens
- The contract template has **not been reviewed by a lawyer** and is not a certified e-signature

## Testing

`pnpm test`: web 397, mobile 30, shared 5 (2026-12-08). CI runs lint, format, types, tests and build. Main web flows were also exercised manually in a headless browser; those scripts are not part of CI.

## Tech stack

| Layer | Technology |
|---|---|
| Web + API | Next.js 16, tRPC, Drizzle |
| Database | PostgreSQL |
| Scheduled jobs | pg-boss |
| Mobile | React Native (Expo) |

## Run locally

Requires Node 22+, pnpm and a local PostgreSQL.

```bash
createdb kosttertib_dev && createdb kosttertib_test
cp .env.example .env            # set DATABASE_URL and AUTH_SECRET (openssl rand -hex 32)
pnpm install
pnpm --filter @kosttertib/web db:migrate
pnpm --filter @kosttertib/web db:seed   # fictional demo data, local only
pnpm dev                                # http://localhost:3000
pnpm --filter @kosttertib/web worker    # scheduled jobs
pnpm check && pnpm test && pnpm build
```

## Configuration

Full list in [.env.example](.env.example) and [deploy/env.production.example](deploy/env.production.example).

| Variable | Purpose |
|---|---|
| `DATABASE_URL`, `AUTH_SECRET` | Required |
| `UPLOAD_DIR` | Upload folder |
| `SMTP_*`, `MAIL_FROM`, `APP_URL` | Password reset email |
| `MIDTRANS_*`, `WHATSAPP_*` | Sandbox integrations, off by default |

## Repository layout

```text
.
├── web/             Next.js + tRPC: web and server
├── mobile/          Expo: tenant app
├── packages/shared/ Types, validation, permission matrix
├── deploy/          Release, backup, restore, monitoring
├── docs/            Documents
└── .env.example
```

More: [Problem](docs/masalah.md) · [Features](docs/fitur.md) · [Roles](docs/peran.md) · [Architecture](docs/arsitektur.md) · [Roadmap](docs/roadmap.md)

## Author

**Rizky Eka Haryadi**  
[GitHub](https://github.com/Rizky28eka) · [LinkedIn](https://www.linkedin.com/in/rizky28eka/) · [Portfolio](https://heyeka.io)
