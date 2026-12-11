---
milestone: MedEz v1.0
version: 0.5.0
updated: 2026-12-11T11:39:00+05:30
---

# Roadmap

> **Current Phase:** 6 - Client Catalogue, Cart & Transactional Orders
> **Status:** ready

## Must-Haves (from SPEC)

- [x] Monorepo (`shared`, `server`, `client`) with strict TypeScript, Express 5, Mongoose 9, React 19, Vite 8, Tailwind CSS
- [x] Verified MongoDB Atlas connection (ping confirmed); 10 of 18 collections implemented (`users`, `company_settings`, `audit_logs`, `suppliers`, `medicines`, `medicine_batches`, `inventory_movements`, `csv_import_history`, `clients`, `client_pricing`)
- [x] JWT auth + RBAC + strict client isolation + no public distributor registration
- [x] Batch-level FEFO inventory + movement audit trail + safe CSV import wizard
- [x] Client management & client-specific pricing (catalogue/cart/orders next in Phase 6)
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
**Objective:** Implement `clients`, `client_pricing`, account activation/deactivation, client-linked user checks, and distributor client management UI.
**Depends on:** Phase 2

**Plans:**
- [x] Plan 5.1: Define `@medez/shared` client & client-pricing Zod schemas and price resolution helper
- [x] Plan 5.2: Create `Client` and `ClientPricing` Mongoose models and enforce active-client checks in auth middleware
- [x] Plan 5.3: Implement `/api/v1/admin/clients` routes (CRUD, status toggle, client-specific pricing, user linking) and update `/api/v1/portal/overview`
- [x] Plan 5.4: Build Distributor Clients & Pricing UI and update Pharmacy Overview UI
- [x] Plan 5.5: Add Phase 5 tests, verify typechecks/builds/tests, and commit Phase 5

---

### Phase 6: Client Catalogue, Cart & Transactional Orders
**Status:** ⬜ Not Started
**Depends on:** Phase 3, Phase 5

### Phase 7: Unavailable Medicine Requests
**Status:** ⬜ Not Started
**Depends on:** Phase 6

### Phase 8: GST Invoicing, Payments, PDF & WhatsApp Sharing
**Status:** ⬜ Not Started
**Depends on:** Phase 6

### Phase 9: Reports, Testing & Production Hardening
**Status:** ⬜ Not Started
**Depends on:** Phase 4, Phase 7, Phase 8
