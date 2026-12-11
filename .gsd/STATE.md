---
updated: 2026-12-11T14:17:00+05:30
---

# Project State

## Current Position

**Milestone:** Milestone 6 — Client Catalogue, Cart & Transactional Orders
**Phase:** 6 - Client Catalogue, Cart & Transactional Orders (Complete)
**Status:** verified
**Plan:** Ready for Phase 7 (Unavailable Medicine Requests)

## Last Action

Completed Phase 6: added `@medez/shared` GST breakdown utility (`CGST+SGST` vs `IGST`) and order/catalogue/notification schemas, created `Order`, `OrderItem`, and `Notification` Mongoose models, implemented permitted client catalogue, non-deducting cart & order submission, distributor order review with transactional FEFO stock reservation on confirm, physical deduction on dispatch, and reservation release on cancellation, plus Pharmacy & Distributor UIs. Verified `typecheck`, `build:server`, `build:client`, and `25/25` Vitest tests.

## Next Steps

1. Implement Phase 7 (`medicine_requests` model, client unavailable-medicine request submission, and distributor response workflow).

## Active Decisions

| Decision | Choice | Made | Affects |
|----------|--------|------|---------|
| Non-deducting cart | Cart state lives client-side (Zustand); stock is untouched until `confirm` (reserves) and `dispatch` (deducts) | 2026-12-11 | Phase 6 |
| Inventory movement accounting | `order_reserve` / `order_release` have `quantityDelta: 0` (soft reservation); `order_deduct` records `-qty` on physical dispatch | 2026-12-11 | Phase 6, 9 |
| GST split calculation | Intra-state (`supplierStateCode === buyerStateCode`) splits `gstRate` 50/50 into CGST+SGST; inter-state uses IGST | 2026-12-11 | Phase 6, 8 |

## Blockers

None.
