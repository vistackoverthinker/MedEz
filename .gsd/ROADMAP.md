---
milestone: MedEz v1.0
version: 0.2.0
updated: 2026-12-11T01:00:00+05:30
---

# Roadmap

> **Current Phase:** 3 - Medicine Catalogue, Batches & Inventory Movements
> **Status:** ready

## Must-Haves (from SPEC)

- [x] Monorepo (`shared`, `server`, `client`) with strict TypeScript, Express 5, Mongoose 9, React 19, Vite 8, Tailwind CSS
- [x] Verified MongoDB Atlas connection (ping confirmed); 3 of 18 collections implemented (`users`, `company_settings`, `audit_logs`)
- [x] JWT auth + RBAC + strict client isolation + no public distributor registration
- [ ] Batch-level FEFO inventory + movement audit trail + CSV import wizard
- [ ] Client pricing, non-deducting cart, transactional orders, unavailable medicine requests
- [ ] Configurable GST invoicing, immutable snapshots, PDFKit, credit notes, WhatsApp sharing
- [ ] Reports (sales, inventory, expiry, outstanding payments, order history) & automated tests

---

## Phases

### Phase 1: Project & Database Foundation
**Status:** ✅ Complete
**Objective:** Configure local Git, baseline ignore/env files, npm workspaces (`shared`, `server`, `client`), TypeScript, Express 5 health server, React 19 + Vite 8 + Tailwind shell, and verify MongoDB Atlas connectivity from the project.

---

### Phase 2: Auth, RBAC, Settings & Audit Logging
**Status:** ✅ Complete
**Objective:** Implement `users`, `company_settings`, `audit_logs`, JWT access/refresh flow, bcrypt hashing, strict distributor vs client isolation middleware, admin settings/user/audit endpoints, seed script, and role-based portal login UI.
**Depends on:** Phase 1

**Plans:**
- [x] Plan 2.1: Install auth dependencies (`bcryptjs`, `jsonwebtoken`, `cookie-parser`) and define `@medez/shared` auth, settings, user, and audit schemas
- [x] Plan 2.2: Implement `User`, `CompanySettings`, `AuditLog` Mongoose models, auth/RBAC/isolation middleware, and auth/admin/portal routes
- [x] Plan 2.3: Implement seed script, client auth store/interceptors, login UI, Distributor Settings/Users/Audit UI, and Pharmacy Portal shell
- [x] Plan 2.4: Add unit & Supertest integration tests, verify typechecks/builds/tests, and commit Phase 2

---

### Phase 3: Medicine Catalogue, Batches & Inventory Movements
**Status:** ⬜ Not Started
**Objective:** Implement `medicines`, `medicine_batches`, `suppliers`, `inventory_movements`, FEFO allocator, low-stock/near-expiry/expired highlighting, and distributor UI.
**Depends on:** Phase 2

---

### Phase 4: Safe CSV Import Wizard
**Status:** ⬜ Not Started
**Objective:** Implement `csv_import_history`, Multer CSV upload, PapaParse preview, column mapping, Zod validation, duplicate detection, downloadable error report, and explicit confirmation.
**Depends on:** Phase 3

---

### Phase 5: Client Management & Client-Specific Pricing
**Status:** ⬜ Not Started
**Objective:** Implement `clients`, `client_pricing`, account activation/deactivation, and distributor client management UI.
**Depends on:** Phase 2

---

### Phase 6: Client Catalogue, Cart & Transactional Orders
**Status:** ⬜ Not Started
**Objective:** Implement `orders`, `order_items`, `notifications`, permitted client catalogue, non-deducting cart, distributor order review, and transaction-safe FEFO stock deduction.
**Depends on:** Phase 3, Phase 5

---

### Phase 7: Unavailable Medicine Requests
**Status:** ⬜ Not Started
**Objective:** Implement `medicine_requests` submission from pharmacies and distributor response workflow.
**Depends on:** Phase 6

---

### Phase 8: GST Invoicing, Payments, PDF & WhatsApp Sharing
**Status:** ⬜ Not Started
**Objective:** Implement `invoices`, `invoice_items`, `invoice_counters`, `payments`, configurable HSN/CGST/SGST/IGST engine, immutable snapshots, PDFKit/print layout, cancellations/credit notes, and WhatsApp click-to-chat / native Web Share fallback.
**Depends on:** Phase 6

---

### Phase 9: Reports, Testing & Production Hardening
**Status:** ⬜ Not Started
**Objective:** Implement reports (sales, inventory, expiry, outstanding payments, order history), Recharts dashboards, unit/integration/E2E tests, and security/build checks.
**Depends on:** Phase 4, Phase 7, Phase 8
