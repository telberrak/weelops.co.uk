# WheelDesk

Production-grade web application for managing the **Wheel Options Strategy** — track CSP → assignment → covered call cycles per ticker, with P&L analytics, CSV import, options screener, and roll analysis.

## Tech stack

| Layer | Stack |
|-------|--------|
| Frontend | React 18, TypeScript, Tailwind CSS, Zustand, TanStack Query, Recharts |
| Backend | Node.js, Express, Prisma, PostgreSQL |
| Auth | JWT + bcrypt, httpOnly cookies, refresh token rotation |
| Market data | IBKR Client Portal API (configurable broker providers, 15-min cache) |
| Deploy | Docker Compose (PostgreSQL, API, Web, Nginx) |

## Quick start (local)

### Prerequisites

- Node.js 20+
- PostgreSQL 16 (or use Docker for DB only)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit DATABASE_URL and JWT secrets
```

Copy `.env` to `apps/api/.env` (or set env vars when running the API).

### 3. Database

```bash
# Start Postgres (optional)
docker compose up db -d

npm run db:generate
cd apps/api && npx prisma migrate deploy   # or: npx prisma migrate dev
npm run db:seed
```

### 4. Run dev servers

```bash
npm run dev
```

- **Web:** http://localhost:5173  
- **API:** http://localhost:3001  

### Demo login

After seeding:

- **Email:** `demo@wheeldesk.app`  
- **Password:** `password123`

## Docker (full stack)

```bash
cp .env.example .env
# Set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET

docker compose up --build
```

- **App:** http://localhost (Nginx → web + API)

## Project structure

```
wheeldesk/
├── apps/
│   ├── api/          # Express REST API (/api/v1)
│   └── web/          # React SPA
├── packages/
│   └── shared/       # Zod schemas + shared types
├── docker-compose.yml
└── nginx.conf
```

## API overview

Base URL: `/api/v1`

| Group | Endpoints |
|-------|-----------|
| Auth | `POST /auth/register`, `/login`, `/refresh`, `/logout` |
| Accounts | CRUD `/accounts` |
| Wheels | CRUD `/wheels`, `GET /wheels/:id/summary`, `GET /wheels/dashboard` |
| Trades | CRUD `/trades`, `POST /trades/import` (multipart CSV) |
| Analytics | `/analytics/portfolio`, `/monthly`, `/heatmap`, `/ticker/:ticker` |
| Alerts | CRUD `/alerts` |
| Market | `GET /market/broker`, `/market/quote/:ticker`, `/options/:ticker`, `/iv-rank/:ticker`, `/screener` |
| Tools | `POST /tools/roll-analyzer` |

All routes except `/auth/register`, `/auth/login`, `/auth/refresh` require a valid JWT (cookie or `Authorization: Bearer`).

## CSV import formats

| Broker | `brokerFormat` value |
|--------|----------------------|
| Tastytrade | `TASTYTRADE` |
| Schwab / TD Ameritrade | `SCHWAB` |
| Interactive Brokers | `IBKR` |
| Webull | `WEBULL` |

Imports deduplicate on `brokerTradeId` per account.

## Market data (IBKR)

WheelDesk uses a **pluggable broker provider** for live quotes, options chains, and IV rank. The default is **IBKR** via the [Client Portal Web API](https://www.interactivebrokers.com/campus/ibkr-api-page/cpapi-v1/).

1. Install and run **IB Gateway** or **Client Portal Gateway** locally (default `https://localhost:5000`).
2. Log in through the Client Portal UI in your browser.
3. Set in `apps/api/.env`:

```env
MARKET_DATA_BROKER=IBKR
IBKR_CP_BASE_URL=https://localhost:5000/v1/api
IBKR_TLS_INSECURE=true
IBKR_LISTING_EXCHANGE=NASDAQ
```

Per-user override: **Settings → Market data broker** (stored in user `settings.marketDataBroker`).

Additional providers can be added under `apps/api/src/brokers/` (Tastytrade, Schwab planned).

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | API + web concurrently |
| `npm run build` | Build all workspaces |
| `npm run db:migrate` | Prisma migrate (API workspace) |
| `npm run db:seed` | Seed demo data |
| `npm run test` | API unit tests (Vitest) |
| `npm run test:e2e` | Playwright end-to-end tests |

## Business logic (server-side)

- **Cost basis:** assignment strike minus put/call premiums collected  
- **Phase:** `CSP` → `HOLDING` → `CC` → `COMPLETED` from trade history  
- **Annualized return:** `(premium / capitalAtRisk) × (365 / daysActive)`  
- **Win rate:** expired worthless, or bought to close &lt; 50% of credit  

## License

Private / all rights reserved unless otherwise specified.

## Documentation

- [Commercial Implementation Plan](./docs/COMMERCIAL_IMPLEMENTATION_PLAN.md) — product roadmap, feature taxonomy, and phased delivery plan for a commercial wheel strategy platform.
- [User Guide](./docs/USER_GUIDE.md) — day-to-day usage: wheels, trades, import, alerts.
- [IBKR Setup](./docs/IBKR_SETUP.md) — connect Interactive Brokers Client Portal for live market data.
