---
milestone: MedEz v1.0
version: 0.8.0
updated: 2026-12-11T14:55:00+05:30
---

# Roadmap

> **Current Phase:** 9 - Reports, Testing & Production Hardening
> **Status:** ready

## Must-Haves (from SPEC)

- [x] Monorepo (`shared`, `server`, `client`) with strict TypeScript, Express 5, Mongoose 9, React 19, Vite 8, Tailwind CSS
- [x] Verified MongoDB Atlas connection (ping confirmed); all 18 of 18 collections implemented
- [x] JWT auth + RBAC + strict client isolation + no public distributor registration
- [x] Batch-level FEFO inventory + movement audit trail + safe CSV import wizard
- [x] Client management, client-specific pricing, permitted catalogue, non-deducting cart, and transactional FEFO orders
- [x] Unavailable medicine requests & distributor responses
- [x] Configurable GST invoicing, auto-invoice on confirm, immutable snapshots, PDFKit, credit notes, WhatsApp sharing
- [ ] Reports (sales, inventory, expiry, outstanding payments, order history) & automated E2E/production checks

---

## Phases

### Phase 1–8: Foundation, Auth, Inventory, CSV Import, Clients, Catalogue, Orders, Medicine Requests, GST Invoicing & WhatsApp
**Status:** ✅ Complete

### Phase 9: Reports, Testing & Production Hardening
**Status:** ⬜ Not Started
**Objective:** Implement reports (sales, inventory, expiry, outstanding payments, order history), Recharts dashboards, E2E tests, and security/build checks.
**Depends on:** Phase 4, Phase 7, Phase 8
