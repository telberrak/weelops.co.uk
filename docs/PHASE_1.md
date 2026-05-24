# Phase 1 — Commercial core

**Goal:** First paid Pro tier with billing, entitlements, email alerts, broker sync, and export.

## Delivered

| # | Feature | API | UI |
|---|---------|-----|-----|
| 1.1 | Stripe billing | `POST /billing/checkout`, `/portal`, webhook, `GET /billing/subscription` | Settings → Upgrade / Manage |
| 1.2 | Entitlements | Limits on wheels (3 free) & accounts (1 free); feature gates | Shown on Settings |
| 1.3 | Email notifications | Resend when alert triggers + `alertEmailEnabled` | Settings toggle |
| 1.4 | IBKR sync v1 | `GET /sync/ibkr/preview`, `POST /sync/ibkr/apply` | API-first (Pro) |
| 1.5 | Open positions | `GET /trades/open-positions` | `/positions` |
| 1.6 | CC screener | `GET /market/cc-screener` | Screener → CC tab (Pro) |
| 1.7 | Roll wizard | `POST /tools/roll` | Use Roll Analyzer + trade entry |
| 1.8 | Earnings calendar | `GET /underlyings/calendar` | `/earnings` |
| 1.9 | Export | `GET /exports/trades.csv`, `/monthly-income.csv` | Trades export (Pro) |
| 1.10 | 2FA TOTP | `/auth/totp/setup`, `/enable`, `/disable` | Settings |

## Dev workflow

1. Run migration: `cd apps/api && npx prisma migrate deploy`
2. **Dev Pro:** Settings → “Dev: activate Pro” (when `NODE_ENV=development` and Stripe unset)
3. **Stripe:** Set `STRIPE_SECRET_KEY`, price IDs, webhook to `/api/v1/billing/webhook`
4. **Email:** Set `RESEND_API_KEY` and enable email alerts in Settings

## Tier limits (`packages/shared/src/subscription.ts`)

- **FREE:** 3 active wheels, 1 account, no broker sync / email / CSV export / CC screener
- **PRO:** 999 wheels, 5 accounts, all Phase 1 features

## Remaining / polish

- IBKR sync UI in Settings
- Roll wizard dedicated page (API ready)
- Monthly income PDF export
- Earnings auto-fetch from vendor API
- Login flow E2E with 2FA
