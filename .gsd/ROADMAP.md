---
milestone: MedEz v1.0
version: 0.7.0
updated: 2026-12-11T14:44:00+05:30
---

# Roadmap

> **Current Phase:** 7 - Unavailable Medicine Requests
> **Status:** executing

## Must-Haves (from SPEC)

- [x] Monorepo (`shared`, `server`, `client`) with strict TypeScript, Express 5, Mongoose 9, React 19, Vite 8, Tailwind CSS
- [x] Verified MongoDB Atlas connection (ping confirmed); 14 of 18 collections after Phase 7
- [x] JWT auth + RBAC + strict client isolation + no public distributor registration
- [x] Batch-level FEFO inventory + movement audit trail + safe CSV import wizard
- [x] Client management, client-specific pricing, permitted catalogue, non-deducting cart, and transactional FEFO orders
- [ ] Unavailable medicine requests & distributor responses
- [ ] Configurable GST invoicing, auto-invoice on confirm, immutable snapshots, PDFKit, credit notes, WhatsApp sharing
- [ ] Reports (sales, inventory, expiry, outstanding payments, order history) & automated tests

---

## Phases

### Phase 1–6: Foundation, Auth, Inventory, CSV Import, Clients, Catalogue & Orders
**Status:** ✅ Complete

### Phase 7: Unavailable Medicine Requests
**Status:** 🔄 In Progress
**Objective:** Implement `medicine_requests` submission from pharmacies and distributor response workflow.
**Depends on:** Phase 6

### Phase 8: GST Invoicing, Payments, PDF & WhatsApp Sharing
**Status:** ⬜ Not Started
**Objective:** Implement `invoices`, `invoice_items`, `invoice_counters`, `payments`, auto-invoice generation on in-stock order confirmation with WhatsApp click-to-chat / native share, PDFKit, print layout, and credit notes.
**Depends on:** Phase 6

### Phase 9: Reports, Testing & Production Hardening
**Status:** ⬜ Not Started
**Depends on:** Phase 4, Phase 7, Phase 8
