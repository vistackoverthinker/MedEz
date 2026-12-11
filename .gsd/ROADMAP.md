---
milestone: MedEz v1.0
version: 0.6.0
updated: 2026-12-11T14:17:00+05:30
---

# Roadmap

> **Current Phase:** 7 - Unavailable Medicine Requests
> **Status:** ready

## Must-Haves (from SPEC)

- [x] Monorepo (`shared`, `server`, `client`) with strict TypeScript, Express 5, Mongoose 9, React 19, Vite 8, Tailwind CSS
- [x] Verified MongoDB Atlas connection (ping confirmed); 13 of 18 collections implemented (`users`, `company_settings`, `audit_logs`, `suppliers`, `medicines`, `medicine_batches`, `inventory_movements`, `csv_import_history`, `clients`, `client_pricing`, `orders`, `order_items`, `notifications`)
- [x] JWT auth + RBAC + strict client isolation + no public distributor registration
- [x] Batch-level FEFO inventory + movement audit trail + safe CSV import wizard
- [x] Client management, client-specific pricing, permitted catalogue, non-deducting cart, and transactional FEFO orders
- [ ] Unavailable medicine requests & distributor responses
- [ ] Configurable GST invoicing, immutable snapshots, PDFKit, credit notes, WhatsApp sharing
- [ ] Reports (sales, inventory, expiry, outstanding payments, order history) & automated tests

---

## Phases

### Phase 1: Project & Database Foundation
**Status:** ✅ Complete

### Phase 2: Auth, RBAC, Settings & Audit Logging
**Status:** ✅ Complete

### Phase 3: Medicine Catalogue, Batches & Inventory Movements
**Status:** ✅ Complete

### Phase 4: Safe CSV Import Wizard
**Status:** ✅ Complete

### Phase 5: Client Management & Client-Specific Pricing
**Status:** ✅ Complete

### Phase 6: Client Catalogue, Cart & Transactional Orders
**Status:** ✅ Complete
**Objective:** Implement `orders`, `order_items`, `notifications`, permitted client catalogue, non-deducting cart, distributor order review, and transaction-safe FEFO stock reservation/deduction.
**Depends on:** Phase 3, Phase 5

**Plans:**
- [x] Plan 6.1: Define `@medez/shared` GST breakdown utility and order/catalogue/notification schemas
- [x] Plan 6.2: Create `Order`, `OrderItem`, and `Notification` Mongoose models
- [x] Plan 6.3: Implement client catalogue, order submission, and transactional FEFO reserve/deduct/release endpoints
- [x] Plan 6.4: Build Pharmacy Catalogue, Cart, Orders UI and Distributor Order Review UI
- [x] Plan 6.5: Add Phase 6 tests, verify typechecks/builds/tests, and commit Phase 6

---

### Phase 7: Unavailable Medicine Requests
**Status:** ⬜ Not Started
**Depends on:** Phase 6

### Phase 8: GST Invoicing, Payments, PDF & WhatsApp Sharing
**Status:** ⬜ Not Started
**Depends on:** Phase 6

### Phase 9: Reports, Testing & Production Hardening
**Status:** ⬜ Not Started
**Depends on:** Phase 4, Phase 7, Phase 8
