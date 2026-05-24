# Phase 0 — Implementation Status

Foundation & ship (target: 4–6 weeks). Started implementation.

## Checklist

| # | Item | Status | Notes |
|---|------|--------|-------|
| 0.1 | Production hardening | Partial | GitHub Actions CI (build, test, E2E); Docker compose unchanged |
| 0.2 | Trade ledger UI | Done | `/trades` — list, filter, edit modal, delete |
| 0.3 | Assignment automation | Done | `tradeAutomationService` — assign put on BUY_STOCK, close CC on SELL_STOCK, reopen wheel |
| 0.4 | Documentation | Done | [USER_GUIDE.md](./USER_GUIDE.md), [IBKR_SETUP.md](./IBKR_SETUP.md) |
| 0.5 | E2E expansion | Partial | `e2e/wheel-flow.spec.ts` — ledger, create wheel, import page |
| 0.6 | Observability | Partial | JSON logger, request logging, enhanced `/health` with DB check |

## Key files

- `apps/api/src/services/tradeAutomationService.ts`
- `apps/api/src/routes/health.ts`
- `apps/api/src/lib/logger.ts`
- `apps/web/src/pages/TradesPage.tsx`
- `.github/workflows/ci.yml`
- `e2e/wheel-flow.spec.ts`

## Remaining for Phase 0 exit

- [ ] Verify `docker compose up --build` end-to-end
- [ ] Sentry or error tracking integration
- [ ] Staging environment documentation
- [ ] E2E: full trade entry flow in browser
- [ ] Integration tests for assignment automation (with test DB)

## Next: Phase 1

See [COMMERCIAL_IMPLEMENTATION_PLAN.md](./COMMERCIAL_IMPLEMENTATION_PLAN.md) — Stripe billing, IBKR sync, email notifications.
