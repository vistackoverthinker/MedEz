---
milestone: MedEz v1.0
version: 0.4.0
updated: 2026-12-11T11:29:00+05:30
---

# Roadmap

> **Current Phase:** 5 - Client Management & Client-Specific Pricing
> **Status:** ready

## Must-Haves (from SPEC)

- [x] Monorepo (`shared`, `server`, `client`) with strict TypeScript, Express 5, Mongoose 9, React 19, Vite 8, Tailwind CSS
- [x] Verified MongoDB Atlas connection (ping confirmed); 8 of 18 collections implemented (`users`, `company_settings`, `audit_logs`, `suppliers`, `medicines`, `medicine_batches`, `inventory_movements`, `csv_import_history`)
- [x] JWT auth + RBAC + strict client isolation + no public distributor registration
- [x] Batch-level FEFO inventory + movement audit trail + safe CSV import wizard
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

### Phase 4: Safe CSV Import Wizard
**Status:** ✅ Complete
**Objective:** Implement `csv_import_history`, Multer CSV upload, PapaParse preview, column mapping, Zod validation, duplicate detection, downloadable error report, and explicit confirmation.
**Depends on:** Phase 3

**Plans:**
- [x] Plan 4.1: Install `multer`, `papaparse` and define `@medez/shared` CSV import schemas & auto-mapper
- [x] Plan 4.2: Create `CsvImportHistory` model and 2-phase validation + transactional commit service
- [x] Plan 4.3: Build `/api/v1/admin/imports` routes (upload, validate, error CSV download, confirm, history)
- [x] Plan 4.4: Build Distributor CSV Import Wizard & History UI
- [x] Plan 4.5: Add CSV validation/duplicate/commit tests, verify builds, and commit Phase 4

---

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
