# IBKR Client Portal Setup

WheelDesk uses the Interactive Brokers **Client Portal Web API** for live quotes, options chains, and IV data when `MARKET_DATA_BROKER=IBKR`.

## Prerequisites

- Interactive Brokers account
- IB Gateway or Client Portal Gateway installed locally
- Browser access to authenticate the gateway session

## Step 1 — Install IB Gateway / Client Portal

Download from [Interactive Brokers](https://www.interactivebrokers.com/en/trading/ibgateway-stable.php) and install IB Gateway or the Client Portal Gateway.

Default local URL: `https://localhost:5000`

## Step 2 — Log in

1. Start IB Gateway / Client Portal.
2. Log in with your IB credentials in the browser UI.
3. Confirm the API session is active (authenticated).

## Step 3 — Configure WheelDesk API

In `apps/api/.env`:

```env
MARKET_DATA_BROKER=IBKR
IBKR_CP_BASE_URL=https://localhost:5000/v1/api
IBKR_TLS_INSECURE=true
IBKR_DEFAULT_EXCHANGE=SMART
IBKR_LISTING_EXCHANGE=NASDAQ
IBKR_KEEPALIVE_INTERVAL_MS=60000
```

Restart the API after changing env vars.

## Step 4 — Verify connection

1. Start the API: `npm run dev -w @wheeldesk/api`
2. Open the web app at http://localhost:5173
3. Go to **Settings → Market data broker**
4. Confirm status shows **Connected** and **Authenticated**

Or call the health endpoint:

```bash
curl http://localhost:3001/health
```

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `IBKR Client Portal unreachable` | Start IB Gateway; confirm port 5000 |
| `Not authenticated` | Log in via Client Portal browser UI |
| TLS / certificate errors | Set `IBKR_TLS_INSECURE=true` for local dev |
| Slow options screener | Reduce strike window; ensure keepalive is running |
| Session timeout | API runs `/tickle` every 60s when IBKR is configured |

## Security notes

- Never expose IB Gateway to the public internet without proper TLS and firewall rules.
- `IBKR_TLS_INSECURE=true` is for **local development only**.
- Production deployments should use secure networking between API and gateway.

## Per-user broker override

Users can set **Settings → Market data broker** to override the server default (`settings.marketDataBroker`).

Supported values: `IBKR`, `TASTYTRADE` (stub), `SCHWAB` (stub), `STUB`.
