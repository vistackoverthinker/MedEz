# SPEC.md — MedEz Project Specification

> **Status**: `FINALIZED`
>
> ⚠️ **Planning Lock**: No code may be written until this spec is marked `FINALIZED`.

## Vision
MedEz is a production-ready B2B medicine inventory, wholesale distribution, GST billing, and pharmacy client-management platform tailored for pharmaceutical distributors and retail pharmacies in Gujarat, India.

## Goals
1. **Batch-Level FEFO Inventory Control** — Track medicines by batch number, expiry, purchase/sale rates, low-stock, near-expiry, and expired states with immutable movement audit trails.
2. **Strict Role-Based & Client-Isolated Ordering** — Provide separate Distributor/Admin and Pharmacy/Client portals with JWT authentication, client-specific pricing, non-deducting carts, and transaction-safe FEFO stock deduction upon order confirmation/dispatch.
3. **Compliant Indian GST Invoicing & Sharing** — Compute configurable HSN-based CGST+SGST (intra-state) or IGST (inter-state), generate atomic invoice numbers with immutable line snapshots, export PDF/print layouts, support credit notes/cancellations, and share via WhatsApp click-to-chat or native Web Share.
4. **Operational Visibility & Safe Bulk Onboarding** — Enable 2-phase validated CSV imports with preview, mapping, duplicate detection, and explicit confirmation, unavailable medicine request workflows, and actionable analytics reports.

## Non-Goals (Out of Scope)
- Public self-registration for distributor/admin accounts.
- Automated WhatsApp Cloud API messaging or external cloud object storage (until credentials are provided; local upload & click-to-chat/native share are used).
- Direct consumer (B2C) e-commerce checkout or retail POS dispensing.

## Constraints
- **Stack**: React 19 + Vite 8 + TypeScript + Tailwind CSS + React Router + Axios + Zustand + React Hook Form + Recharts; Node.js 26 + Express 5 + TypeScript + Mongoose 9 + MongoDB Atlas + JWT + bcrypt + Zod + PapaParse + PDFKit + Multer.
- **Security & Data Isolation**: Never expose purchase prices, supplier margins, or administrative records to pharmacy clients; never commit `.env`, credentials, uploads, or generated PDFs.
- **Inventory & Tax Integrity**: Never deduct inventory on cart creation; never silently overwrite stock or pricing; never hardcode a single GST rate; use MongoDB transactions for stock allocation/deduction and invoice generation.
- **Compliance**: Validate Indian GST invoice and pharmaceutical licensing (Drug License, GSTIN) fields before real-world production deployment.

## Success Criteria
- [ ] All 18 MongoDB collections modeled with indexes, validation, and transactional integrity.
- [ ] Distributor and Pharmacy portals enforce strict backend RBAC and client data isolation.
- [ ] CSV import previews, validates, detects duplicates, outputs error reports, and commits only on explicit confirmation.
- [ ] Orders allocate batches using FEFO inside MongoDB transactions and generate immutable GST invoice snapshots + PDFs + WhatsApp share links.
- [ ] Automated unit, integration, and E2E tests plus production builds pass cleanly.

---

*Last updated: 2026-12-11*
