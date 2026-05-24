# WheelDesk Commercial Implementation Plan

A roadmap to evolve the current MVP into a **commercial-grade wheel options strategy platform** — from solo traders to paying subscribers with broker integrations, automation, and institutional polish.

---

## 1. Product vision

**WheelDesk** helps options traders run the wheel strategy systematically: sell cash-secured puts → manage assignment → sell covered calls → track cost basis, rolls, and performance per ticker and portfolio.

### Target users

| Segment | Needs |
|---------|--------|
| Retail wheel traders | Trade log, P&L, screener, alerts, CSV import |
| Active premium sellers | Roll tools, DTE/earnings risk, multi-account |
| Small RIAs / coaches | Client sub-accounts, reporting, white-label (later) |

**Commercial positioning:** “The operating system for your wheel portfolio” — not a broker, not generic portfolio tracking; **wheel-native** lifecycle, math, and workflow.

---

## 2. Current state (baseline)

What exists today (~**MVP / early beta**):

| Area | Status |
|------|--------|
| Auth | JWT, refresh cookies, register/login, change password |
| Core data | Users, accounts, wheels, trades, underlyings, alerts |
| Wheel math | Cost basis, phase detection, win rate, annualized return, capital at risk |
| Wheel sync | Premium, shares, COMPLETED status on trade changes |
| Trades | Manual entry, roll-from picker, CSV import wizard (5 brokers) |
| Analytics | Portfolio, monthly income, heatmap, per-ticker |
| Tools | CSP screener, roll analyzer, roll chain viz |
| Alerts | Price/DTE/earnings; scheduler + manual evaluate |
| Market data | IBKR Client Portal (+ stubs for Tastytrade/Schwab) |
| UX | Light/dark theme, mobile bottom nav, virtualized tables, basic E2E |
| Deploy | Docker Compose, Prisma migrations |

**Gaps vs commercial product:** billing, broker OAuth/sync, trade list/edit UI, assignment automation, email/push, tax reporting, multi-tenant teams, compliance, production ops, and deeper wheel-specific intelligence.

---

## 3. Feature taxonomy

### 3.1 Core wheel features (must-have for commercial v1)

| Feature | Description | Today |
|---------|-------------|--------|
| Wheel lifecycle | CSP → HOLDING → CC → COMPLETED with reopen rules | Partial |
| Trade ledger | Full CRUD, filters, open/closed legs | API only |
| Roll management | Roll chains, BTC/STO rolls, credit/debit tracking | Partial |
| Cost basis engine | Effective basis, break-even, assignment impact | Done |
| Premium accounting | Realized/unrealized by leg, wheel, ticker, account | Partial |
| CSV / broker import | Presets + mapping + dedup | Done |
| Live broker sync | Positions & fills from IBKR/Tastytrade/Schwab | Missing |
| CSP screener | Delta, DTE, yield, distance, IV rank | Basic |
| CC screener | OTM calls vs basis, yield on shares | Missing |
| Roll decision support | Compare roll vs take assignment vs close | Basic analyzer |
| Alerts | DTE, price, earnings, IV spike, assignment risk | Partial |
| Dashboard | Active wheels, expirations, capital deployment | Done |
| Analytics | Income, win rate, heatmap, ticker stats | Done |
| Multi-account | IRA vs taxable, paper vs live | Data model only |
| Earnings calendar | Manual + auto-fetch, alert integration | Partial |

### 3.2 Suggested additional features (differentiators)

These are worth adding for a **paid** product:

#### Strategy & risk

- **Wheel scorecard** per ticker: historical wheel count, avg cycle length, assignment rate, avg premium per cycle
- **Capital allocator**: “You have $X idle — ranked CSP ideas under your rules”
- **Portfolio Greeks snapshot** (aggregate delta/theta by account) — even if simplified
- **Earnings blackout rules**: auto-flag wheels with open legs into earnings
- **Tax lot awareness**: short-term vs long-term on assigned shares (US)
- **Wash sale hints** (informational, not tax advice)

#### Workflow

- **Trade templates**: “Standard 30–45 DTE CSP at 0.30 delta” one-click prefill
- **Wheel playbooks**: saved rules per ticker (min premium, max assignment tolerance)
- **Batch close**: mark multiple legs expired/assigned from expiration calendar
- **Journal / notes** per wheel with tags (#earnings, #rolled, #mistake)
- **What-if simulator**: “If assigned at $170, next CC at $175 yields…”

#### Market data & automation

- **Auto-refresh open leg marks** (mid, delta, DTE) daily
- **IV rank / percentile** on screener and wheel detail
- **Unusual activity / volume** flag on watchlist tickers
- **Scheduled reports** (weekly income email)

#### Integrations

- **Broker read-only OAuth** (positions, transactions) — primary growth lever
- **Optional write path** (place orders) — phase 3+, heavy compliance
- **Google/Apple SSO**
- **Webhook / Zapier** for power users
- **Export**: CSV, PDF monthly statement, TurboTax-friendly summary

#### Commercial / platform

- **Stripe subscriptions** (Free / Pro / Advisor tiers)
- **Usage limits** on free tier (wheels, accounts, screener runs)
- **2FA / passkeys**
- **Audit log** (who changed what)
- **GDPR**: export/delete account
- **Status page + SLA** for Pro

---

## 4. Recommended pricing tiers (draft)

| Tier | Price | Limits | Features |
|------|-------|--------|----------|
| **Free** | $0 | 3 wheels, 1 account, manual import | Dashboard, basic analytics, CSV import |
| **Pro** | $19–29/mo | Unlimited wheels, 5 accounts | Live sync (1 broker), screener, alerts, email |
| **Pro+** | $49/mo | Multi-broker, advanced analytics | IV tools, tax export, priority support |
| **Advisor** | $99+/mo | Multi-client | Sub-accounts, reporting, (future white-label) |

Market data costs (IBKR user-owned vs vendor API) should be reflected in tier design.

---

## 5. Architecture evolution

```mermaid
flowchart TB
  subgraph clients [Clients]
    Web[React SPA]
    Mobile[Future PWA / Mobile]
  end

  subgraph api [API Layer]
    REST[Express REST]
    Jobs[Job Worker]
    WS[Optional WebSocket]
  end

  subgraph data [Data]
    PG[(PostgreSQL)]
    Redis[(Redis Cache)]
    S3[S3 Exports]
  end

  subgraph external [External]
    IBKR[IBKR CP API]
    TT[Tastytrade API]
    Schwab[Schwab API]
    Stripe[Stripe]
    Email[Resend / SendGrid]
    MD[Optional Market Data Vendor]
  end

  Web --> REST
  REST --> PG
  REST --> Redis
  Jobs --> PG
  Jobs --> IBKR
  Jobs --> TT
  Jobs --> Schwab
  Jobs --> Email
  REST --> Stripe
  Jobs --> S3
```

### Near-term technical investments

| Component | Purpose |
|-----------|---------|
| **Redis** | Market data cache, rate limits, job queues |
| **BullMQ / worker process** | Alert eval, broker sync, email, mark-to-market |
| **Separate `apps/worker`** | Scale jobs independently from API |
| **Event log table** | `WheelEvent`, `TradeEvent` for audit + replay |
| **Feature flags** | Launch tiers gradually (LaunchDarkly or simple DB flags) |

---

## 6. Phased implementation plan

### Phase 0 — Foundation & ship (4–6 weeks)

**Goal:** Reliable beta you can charge for later.

| # | Work | Deliverables |
|---|------|--------------|
| 0.1 | **Production hardening** | Docker verified, CI (build + test + E2E), staging env, secrets management |
| 0.2 | **Trade ledger UI** | Trades list, edit, delete, filters (open/closed, ticker, wheel) |
| 0.3 | **Assignment automation** | `BUY_STOCK` closes assigned put; `SELL_STOCK` + CALLED_AWAY completes wheel; reopen rules |
| 0.4 | **Documentation** | User guide, API docs, runbook for IBKR setup |
| 0.5 | **E2E expansion** | Wheel create → trade → dashboard → import preview |
| 0.6 | **Observability** | Structured logging, health checks, error tracking (Sentry) |

**Exit criteria:** Demo user can run a full wheel cycle in UI without touching API directly; CI green on every PR.

---

### Phase 1 — Commercial core (8–10 weeks)

**Goal:** First paid “Pro” tier.

| # | Work | Deliverables |
|---|------|--------------|
| 1.1 | **Stripe billing** | Plans, checkout, portal, webhooks, `subscription` on User |
| 1.2 | **Entitlements middleware** | Wheel/account limits, feature gates |
| 1.3 | **Email notifications** | Resend/SendGrid: alert triggered, weekly digest |
| 1.4 | **IBKR sync v1** | Read-only: pull recent fills → match/create trades |
| 1.5 | **Open positions view** | Synced legs with live mark, DTE, P/L |
| 1.6 | **CC screener** | Calls vs cost basis, OTM %, yield on shares |
| 1.7 | **Enhanced roll workflow** | Roll wizard: close leg + open leg in one flow with credit calc |
| 1.8 | **Earnings auto-fetch** | IBKR/fundamentals or vendor; calendar page |
| 1.9 | **Export** | Trades CSV, monthly income PDF |
| 1.10 | **2FA (TOTP)** | Optional for all users; required for Advisor later |

**Exit criteria:** Paying user on Pro with IBKR sync, email alerts, and exports.

---

### Phase 2 — Broker breadth & intelligence (8–12 weeks)

**Goal:** Best-in-class wheel workflow.

| # | Work | Deliverables |
|---|------|--------------|
| 2.1 | **Tastytrade OAuth + sync** | Live quotes, chain, transaction import |
| 2.2 | **Schwab OAuth + sync** | Same surface as Tastytrade |
| 2.3 | **Wheel scorecard** | Per-ticker historical stats UI |
| 2.4 | **Capital allocator** | Rank CSP candidates under user prefs |
| 2.5 | **IV rank integration** | Screener + wheel detail; cache aggressively |
| 2.6 | **Portfolio risk panel** | Capital at risk, idle cash, concentration by sector |
| 2.7 | **Playbooks & templates** | Saved screener/trade presets |
| 2.8 | **Mark-to-market job** | Nightly update open leg mids/deltas |
| 2.9 | **Mobile PWA** | Installable, push notifications (web push) |
| 2.10 | **Performance** | IBKR parallel fetches, Redis cache, Analytics lazy chunks |

**Exit criteria:** User can choose broker, auto-import trades, screen puts and calls, and see portfolio-level risk.

---

### Phase 3 — Scale & advisor (10–14 weeks)

**Goal:** Higher ARPU and retention.

| # | Work | Deliverables |
|---|------|--------------|
| 3.1 | **Teams / organizations** | Org model, invite members, roles (owner, viewer) |
| 3.2 | **Advisor dashboard** | Aggregate client wheels (with consent) |
| 3.3 | **Audit log** | Immutable event stream for compliance |
| 3.4 | **Tax reporting pack** | Premium summary by year, ST/LT hints, 1099-style export |
| 3.5 | **What-if simulator** | Assignment and roll scenarios |
| 3.6 | **Webhook API** | Public API keys for Pro+ (read-only) |
| 3.7 | **SOC2-lite practices** | Encryption at rest, backup policy, penetration test |
| 3.8 | **Localization prep** | USD first; currency field on accounts |

**Exit criteria:** Advisor tier sellable; tax export used by beta customers.

---

### Phase 4 — Optional advanced (ongoing)

| Feature | Notes |
|---------|--------|
| Order placement | Requires broker write API, disclaimers, kill switch |
| AI roll suggestions | LLM + structured wheel context; guardrails required |
| Social / community | Shared anonymized stats — low priority |
| Native mobile apps | After PWA proves demand |
| White-label | B2B for coaches |

---

## 7. Data model extensions (commercial)

Planned schema additions (high level):

```
User
  + stripeCustomerId, subscriptionTier, subscriptionStatus, trialEndsAt
  + twoFactorEnabled, emailVerifiedAt

Organization (Phase 3)
  + members, roles

BrokerConnection
  + userId, broker, oauthTokens (encrypted), lastSyncAt, status

SyncedPosition / SyncedFill
  + raw broker payload, matchedTradeId

WheelEvent / AuditLog
  + entity, action, payload, userId, timestamp

Watchlist
  + tickers, playbook rules

ReportJob
  + type, schedule, lastRunAt
```

---

## 8. Compliance & legal (commercial checklist)

Before taking money at scale:

| Item | Action |
|------|--------|
| **Disclaimer** | Not investment advice; not a broker-dealer |
| **Terms of Service / Privacy** | Lawyer-reviewed; GDPR/CCPA if EU/CA users |
| **Market data** | IBKR user agreement vs redistribute vendor terms |
| **Securities advertising** | Avoid performance guarantees in marketing |
| **Tax features** | Label as informational; recommend CPA |
| **Security** | OWASP top 10, dependency scanning, secret rotation |
| **Incident response** | Runbook for breach / outage |

---

## 9. Team & effort estimate

Rough effort for **Phase 0 + 1** (commercial launch):

| Role | FTE | Duration |
|------|-----|----------|
| Full-stack engineer | 1.0 | 4–5 months |
| Part-time designer | 0.25 | UX for billing, trade ledger, roll wizard |
| Part-time DevOps | 0.15 | CI, staging, monitoring |
| Legal (contract) | — | ToS, privacy, billing terms |

Solo founder: treat Phase 0 as **6 weeks**, Phase 1 as **+10 weeks** (~4 months to first paid launch).

---

## 10. Success metrics (KPIs)

| Metric | Target (6 mo post-launch) |
|--------|---------------------------|
| Registered users | 500+ |
| Paid conversion | 5–10% of active |
| Weekly active traders | 40% of registered |
| Wheels with ≥1 trade/week | 60% of active wheels |
| Broker sync adoption | 50% of Pro users |
| Churn (monthly) | < 5% Pro |
| NPS | > 40 |

**North star:** *Weekly premium tracked per active user* (proxy for habit + value).

---

## 11. Suggested immediate next sprint (2 weeks)

If executing toward commercial v1:

1. **Trade ledger page** — list, filter, edit, delete
2. **Assignment automation** — close puts on assignment, complete on called away
3. **CI + Docker verification** — one-command deploy
4. **Stripe skeleton** — products/prices, webhook handler, “Upgrade” in Settings
5. **README + landing copy** — position as wheel-specific vs generic trackers

---

## 12. Summary roadmap

```mermaid
gantt
  title WheelDesk Commercial Roadmap
  dateFormat YYYY-MM
  section Foundation
  Phase 0 Production + Trade UI     :2025-06, 6w
  section Monetize
  Phase 1 Stripe + IBKR Sync + Email :2025-07, 10w
  section Differentiate
  Phase 2 Multi-broker + Intelligence :2025-10, 12w
  section Scale
  Phase 3 Advisor + Tax + API       :2026-01, 14w
```

---

## 13. Bottom line

The project has a strong MVP skeleton. The path to commercial is:

1. **Complete the daily trading loop in UI**
2. **Add billing + broker sync**
3. **Deepen wheel-specific intelligence** competitors don’t offer

Phases 0–1 get you to revenue; Phases 2–3 build moat and ARPU.
