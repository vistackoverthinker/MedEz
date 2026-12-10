---
milestone: MedEz v1.0
version: 0.3.0
updated: 2026-12-11T01:09:00+05:30
---

# Roadmap

> **Current Phase:** 4 - Safe CSV Import Wizard
> **Status:** ready

## Must-Haves (from SPEC)

- [x] Monorepo (`shared`, `server`, `client`) with strict TypeScript, Express 5, Mongoose 9, React 19, Vite 8, Tailwind CSS
- [x] Verified MongoDB Atlas connection (ping confirmed); 7 of 18 collections implemented (`users`, `company_settings`, `audit_logs`, `suppliers`, `medicines`, `medicine_batches`, `inventory_movements`)
- [x] JWT auth + RBAC + strict client isolation + no public distributor registration
- [x] Batch-level FEFO inventory + movement audit trail (CSV import wizard next in Phase 4)
- [ ] Client pricing, non-deducting cart, transactional orders, unavailable medicine requests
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
**Objective:** Implement `medicines`, `medicine_batches`, `suppliers`, `inventory_movements`, FEFO allocator, low-stock/near-expiry/expired highlighting, and distributor UI.
**Depends on:** Phase 2

**Plans:**
- [x] Plan 3.1: Add `@medez/shared` schemas & stock/expiry classification helpers
- [x] Plan 3.2: Create `Supplier`, `Medicine`, `MedicineBatch`, `InventoryMovement` Mongoose models & transaction utility
- [x] Plan 3.3: Implement FEFO allocator, inventory/batch/supplier/medicine services, and `/api/v1/admin/*` routes
- [x] Plan 3.4: Build Distributor Medicines, Batches/FEFO, Suppliers, and Movements UI
- [x] Plan 3.5: Add FEFO & inventory tests, verify typechecks/builds/tests, and commit Phase 3

---

### Phase 4: Safe CSV Import Wizard
**Status:** ⬜ Not Started
**Depends on:** Phase 3

### Phase 5: Client Management & Client-Specific Pricing
**Status:** ⬜ Not Started
**Depends on:** Phase 2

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
