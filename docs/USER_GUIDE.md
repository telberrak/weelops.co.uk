# WheelDesk User Guide

Quick reference for running the wheel strategy in WheelDesk.

## Getting started

1. Register or log in (demo: `demo@wheeldesk.app` / `password123` after seed).
2. Create a **brokerage account** under Settings.
3. **Start a wheel** on the Wheels page (pick ticker + account).
4. Record trades manually, via CSV import, or (Phase 1+) broker sync.

## The wheel cycle

```
SELL PUT (CSP) → assignment → HOLDING shares → SELL CALL (CC) → called away → COMPLETED
                      ↓ rolls / BTC along the way
```

WheelDesk tracks phase automatically from your trade history.

## Recording trades

### Manual entry

**Trades → New trade**

- Select account and wheel
- Optionally mark as **roll of** an open leg
- Save — prior leg closes as ROLLED when rolling

### CSV import

**Trades → Import CSV**

1. Upload file and pick broker format (Tastytrade, Schwab, IBKR, Webull, Custom)
2. Map columns
3. Review preview and confirm

### Trade ledger

**Trades** lists all legs with filters (ticker, open/closed, account, wheel). Edit or delete from the ledger.

## Automation (Phase 0)

When you record:

- **BUY_STOCK** — open cash-secured put on the wheel closes as **ASSIGNED**
- **SELL_STOCK** — open covered call closes as **CALLED_AWAY**; wheel may complete
- **SELL_PUT** on a completed wheel — wheel **reopens** as ACTIVE

## Dashboard

- Active wheels with phase, strike, DTE, premium, distance to strike
- Upcoming expirations
- Monthly income and capital utilization charts

## Screener

Find CSP candidates by delta, DTE, and minimum annualized yield. Requires IBKR (or future broker) for live chains.

## Roll analyzer

Compare roll scenarios (credit, DTE extension) before entering the new leg.

## Alerts

Create alerts for price, DTE, or earnings proximity. Background evaluation runs every 5 minutes (disable in Settings → Notifications).

## Settings

- **Appearance** — light / dark theme
- **Wheel preferences** — target delta, DTE range
- **Market data broker** — IBKR default; see [IBKR Setup](./IBKR_SETUP.md)
- **Notifications** — alert scheduler toggles
- **Earnings** — set next earnings date on wheel detail sidebar

## Keyboard / mobile

On mobile, use the bottom navigation (Home, Wheels, Trades, Settings).

## Support

- API health: banner at top if server offline
- IBKR status: banner with link to Settings when gateway down
