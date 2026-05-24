# Phase 2 — Broker breadth & intelligence

**Goal:** Best-in-class wheel workflow with portfolio intelligence.

## Delivered

### Batch 1
| # | Feature | API | UI |
|---|---------|-----|-----|
| 2.3 | Wheel scorecard | `GET /analytics/scorecards` | Analytics → Scorecards |
| 2.4 | Capital allocator | `GET /analytics/allocator` | `/allocator` |
| 2.5 | IV rank in screener | IV rank on screener | Screener CSP header |
| 2.6 | Portfolio risk panel | `GET /analytics/risk` | Analytics → Risk |
| 1.4 | IBKR sync UI | sync routes | Settings |
| 1.7 | Roll wizard page | `POST /tools/roll` | `/tools/roll-wizard` |

### Batch 2
| # | Feature | API | UI |
|---|---------|-----|-----|
| 2.7 | Playbooks | CRUD `/playbooks` | `/playbooks` (Pro) |
| 2.8 | Mark-to-market | Live option mids on open positions | `/positions` |
| 2.8 | MTM scheduler | `MARK_TO_MARKET_INTERVAL_MS` | background job |
| 1.8 | Earnings auto-fetch | `POST /underlyings/refresh-earnings` | Earnings → Auto-fetch |
| 2.5 | IV on wheel detail | `GET /market/iv-rank/:ticker` | Wheel sidebar |
| 2.9 | PWA | `manifest.webmanifest`, `sw.js` | installable shell |

## Configuration

```env
# Optional: periodic mark refresh (ms; 0 = off)
MARK_TO_MARKET_INTERVAL_MS=3600000

# Optional: Finnhub earnings calendar
FINNHUB_API_KEY=
```

### Batch 3 (scaffold)
| # | Feature | API | UI |
|---|---------|-----|-----|
| 2.1 | Tastytrade OAuth | `/brokers/tastytrade/connect`, OAuth callback | Settings → Broker connections |
| 2.2 | Schwab OAuth | `/brokers/schwab/connect`, OAuth callback | Settings → Broker connections |
| — | Demo connect | `POST /brokers/:broker/connect/demo` | When OAuth env vars unset |

## Still open

| # | Feature |
|---|---------|
| 2.1 | Tastytrade live quotes + transaction sync |
| 2.2 | Schwab live quotes + transaction sync |
| 2.10 | Redis cache / worker process |

## Try it

1. **Playbooks** (Pro) — save CSP/CC presets
2. **Positions** — live marks when IBKR connected
3. **Earnings** — Auto-fetch with Finnhub key
4. **Install PWA** — Chrome → Install app (after deploy with HTTPS)
