# MedEz User Manual — Roles & Capabilities

MedEz is a B2B wholesale pharmaceutical inventory, order management, and Indian GST billing platform with two strictly separated user roles:

| Role | Code | Portal Route | Primary Responsibility |
| :--- | :--- | :--- | :--- |
| **Distributor Admin** | `distributor_admin` | `/distributor` | Owns inventory, batches, CSV imports, pharmacy onboarding, pricing, order approval, FEFO dispatch, GST invoicing, payments, and system configuration. |
| **Pharmacy Client** | `pharmacy_client` | `/portal` | Browses permitted wholesale medicines and contracted prices, builds a cart, submits order requests, requests unavailable medicines, and views/downloads its own GST invoices. |

> **Security & Isolation Guarantees**
> - **No public distributor registration:** Accounts are created via the initial seed script or by an existing `distributor_admin`.
> - **Strict client isolation:** Every `pharmacy_client` session is bound to its `clientId`. Pharmacies cannot view other pharmacies, admin settings, supplier details, or distributor purchase prices.
> - **Immediate deactivation:** Deactivating a user or pharmacy client immediately blocks API access and revokes active refresh sessions.

---

## 1. Signing In & Account Security (Both Roles)

- Open `/login` and sign in with your email and password (minimum 8 characters).
- After login, MedEz redirects automatically:
  - `distributor_admin` → `/distributor`
  - `pharmacy_client` → `/portal`
- Both roles can update their own password under **Account Security** (`/distributor/security` or `/portal/security`). Changing a password revokes existing refresh sessions across devices.

---

## 2. Distributor Admin (`distributor_admin`) Guide

All distributor features live inside the `/distributor` workspace sidebar.

### 2.1 Overview (`/distributor`)
- Displays live API & database health, active medicine count, low-stock and out-of-stock counts, near-expiry and expired batch alerts, company GST profile summary, active user count, and recent security audit events.

### 2.2 Company & GST Settings (`/distributor/settings`)
- Configure the distributor's legal trade name, 15-character **GSTIN**, Drug License numbers (**Form 20B** and **Form 21B**), registered address, **State & 2-digit State Code** (defaults to `24` for Gujarat), invoice/credit-note prefixes (`MEZ`, `MEZ-CN`), default low-stock threshold, near-expiry warning window (days), bank details, and invoice terms & conditions.
- The distributor's `stateCode` is compared against each pharmacy's `stateCode` to determine **CGST + SGST** (intra-state) vs **IGST** (inter-state).

### 2.3 Users & Access Control (`/distributor/users`)
- View all distributor and pharmacy user accounts.
- Provision new `distributor_admin` accounts or `pharmacy_client` accounts linked to a client ID.
- Activate or deactivate any account (self-deactivation is blocked to prevent accidental admin lockout).

### 2.4 Pharmacy Clients & Client-Specific Pricing (`/distributor/clients`)
- **Onboard Pharmacy Clients:** Register retail pharmacies with a unique `clientCode`, pharmacy name, owner name, phone, **WhatsApp number**, email, **Drug License number**, optional GSTIN, address, `stateCode`, credit limit, and payment terms (days). You can also create the pharmacy's initial `/portal` login user in the same step.
- **Activate / Deactivate Clients:** Deactivating a client immediately revokes all linked pharmacy users' refresh tokens and blocks portal access.
- **Client-Specific Pricing:** Click **Pricing & Users** on any client to set custom wholesale prices for specific medicines. When active, custom rates override the medicine's default wholesale price for that pharmacy only; removing the override reverts the pharmacy to the standard wholesale price.
- **Linked Portal Users:** Add additional login accounts for a pharmacy from the client detail panel.

### 2.5 Medicines Catalogue (`/distributor/medicines`)
- Create and edit medicine master records: `SKU`, brand name, generic/salt composition, manufacturer, dosage form, pack size, unit, **HSN code**, configurable **GST slab** (`0%`, `5%`, `12%`, `18%`, `28%`), schedule (`OTC`, `H`, `H1`, `X`, `G`), default MRP, default wholesale sale price, optional per-medicine low-stock threshold, and cold-chain flag.
- Filter medicines by search text or stock status (`in_stock`, `low_stock`, `out_of_stock`).
- Jump directly to a medicine's batches via **Batches**.

### 2.6 Batches, Expiry Alerts & FEFO Simulator (`/distributor/batches`)
- **Receive Batch:** Add stock with batch number (unique per medicine), optional supplier, manufacture date, expiry date, received quantity, purchase price, MRP, wholesale sale price, and rack location. Receiving a batch automatically logs a `purchase_in` entry in Stock Movements.
- **Expiry & Stock Highlighting:** Batches are classified as `healthy`, `near_expiry` (within configured `nearExpiryDays`), `expired`, or `depleted`.
- **Adjust Stock / Write-off:** Perform `adjustment_in`, `adjustment_out`, `return_in`, or `expired_writeoff` with a mandatory audit reason. Stock cannot go below zero or below reserved order quantities.
- **FEFO Allocation Simulator:** Test how **First-Expired-First-Out (FEFO)** allocates non-expired sellable batches for any medicine and quantity before confirming orders.

### 2.7 Suppliers (`/distributor/suppliers`)
- Maintain pharmaceutical manufacturers and stockist suppliers (name, phone, GSTIN, drug license, city/state, active/inactive status).

### 2.8 Stock Movements Ledger (`/distributor/movements`)
- Inspect the immutable, chronological inventory ledger across `purchase_in`, `csv_import`, `order_reserve`, `order_release`, `order_deduct`, `adjustment_in`, `adjustment_out`, `return_in`, and `expired_writeoff`.

### 2.9 Safe CSV Inventory Import Wizard (`/distributor/imports`)
Bulk-onboard medicines and batches safely in four explicit steps:
1. **Upload `.csv`:** Download the sample CSV template or upload your CSV file.
2. **Map Columns & Duplicate Policy:** Map CSV columns (auto-suggested from common pharma headers) and choose how duplicate `SKU + Batch` rows are handled:
   - `Skip duplicate batches` (safe default)
   - `Reject import if duplicates exist`
3. **Validate & Preview:** Inspect row-by-row validation results, download the CSV Error Report (`.csv`) if any errors exist, and confirm existing medicine pricing or batch quantities will **not** be silently overwritten.
4. **Explicit Confirmation:** Check the confirmation box and click **Confirm & Commit Import** to atomically create unseen medicines, insert new batches, and log `csv_import` movements. Past imports remain visible in **Import History**.

### 2.10 Order Review, FEFO Dispatch & Auto-Invoicing (`/distributor/orders`)
Manage incoming pharmacy order requests through their lifecycle:
1. **Review:** Filter by status (`submitted`, `under_review`, `confirmed`, `dispatched`, `delivered`, `cancelled`, `rejected`). Mark an order `under_review`, adjust approved quantities downward if needed, or `reject` with a mandatory reason.
2. **Confirm & Reserve FEFO Stock:** Click **Confirm & Reserve FEFO Stock** (only succeeds when valid non-expired stock is available):
   - Allocates earliest-expiring non-expired batches via FEFO and atomically reserves `quantityReserved`.
   - With **Auto-generate GST Invoice & prepare WhatsApp send on confirmation** checked (enabled by default), MedEz automatically creates an immutable **GST Tax Invoice** (`MEZ-YYYY-NNNN`) in the same transaction and displays a banner with a one-click **Send Invoice to WhatsApp** button pre-addressed to the pharmacy's WhatsApp/phone number.
3. **Dispatch & Deduct Stock:** Click **Dispatch & Deduct Stock** when shipping. This atomically deducts both physical `quantityAvailable` and `quantityReserved` and logs `order_deduct` movements.
4. **Mark Delivered / Cancel:** Mark dispatched orders `delivered`. Cancelling a `confirmed` (undispatched) order automatically releases reserved batch stock and issues a credit note if an invoice had already been generated.

### 2.11 GST Invoices, Payments, PDF & WhatsApp (`/distributor/invoices`)
- View all **Tax Invoices** and **Credit Notes** with search and status/type filters.
- **Inspect Invoice:** View immutable supplier/buyer snapshots, HSN codes, batch numbers, CGST/SGST or IGST breakdown, and payment history.
- **Export & Print:** Click **Download PDF** (A4 PDFKit document) or **Print** for a clean print layout.
- **WhatsApp Delivery:** Click **WhatsApp** / **Send via WhatsApp** to open `wa.me` click-to-chat pre-filled with the pharmacy's number and itemized GST invoice summary (with native Web Share and clipboard copy fallbacks).
- **Record Payments:** Log `cash`, `upi`, `neft_rtgs`, `cheque`, `card`, or `adjustment` payments; invoice status updates automatically to `partially_paid` or `paid`.
- **Cancel & Credit Note:** Cancel a tax invoice with a mandatory reason and automatically issue a linked GST Credit Note (`MEZ-CN-YYYY-NNNN`).

### 2.12 Reports & Analytics (`/distributor/reports`)
- Switch across five live reporting tabs with Recharts visualizations and **Export CSV**:
  - **Sales & GST:** Date-range revenue trend, CGST/SGST/IGST breakdown, credit notes, net sales, collected vs outstanding, top medicines, and top clients.
  - **Inventory Valuation:** Sellable units, purchase cost value vs wholesale value, and stock status distribution (`in_stock`, `low_stock`, `out_of_stock`).
  - **Expiry Risk:** Batches bucketed into `Expired`, `0-30 Days`, `31-60 Days`, `61-nearExpiryDays`, and healthy horizon with stock value at risk.
  - **Outstanding Payments:** Receivables aging (`Current`, `1-30 Days`, `31-60 Days`, `60+ Days`) and per-pharmacy balances due.
  - **Order History:** Date-filtered order counts and volumes across every lifecycle status.

### 2.13 Unavailable Medicine Requests & Notifications
- **Medicine Requests (`/distributor/requests`):** Review out-of-stock or unlisted medicine requests from pharmacies and reply with status (`acknowledged`, `sourcing`, `available`, `unavailable`, `fulfilled`), expected availability date, and optional quoted rate.
- **Notifications (`/distributor/notifications`):** View new order alerts and medicine request notifications and mark them as read.
- **Audit Logs (`/distributor/audit-logs`):** Search and inspect immutable security and configuration events.

---

## 3. Pharmacy Client (`pharmacy_client`) Guide

All pharmacy features live inside the `/portal` workspace and are strictly scoped to the logged-in pharmacy.

### 3.1 Overview (`/portal`)
- Displays your pharmacy profile (`clientCode`, Drug License number, GSTIN, credit limit, payment terms) and the wholesale distributor's GSTIN, contact phone, and location.

### 3.2 Permitted Medicine Catalogue (`/portal/catalogue`)
- Search active medicines by brand name, salt/generic composition, SKU, or manufacturer, and filter to **In-stock items only**.
- View your **effective wholesale rate** (contracted custom prices show a **Custom Rate** badge), MRP, HSN & GST%, and live sellable stock.
- **Add to Cart:** Add quantities up to available stock. Adding items to the cart does **not** reserve or deduct distributor inventory.
- **Request Restock:** For out-of-stock medicines, click **Request Restock** to jump directly to a pre-filled unavailable medicine request.

### 3.3 Order Cart (`/portal/cart`)
- Review items, adjust quantities, remove items, add optional delivery/order notes, and view an estimated GST breakdown (**CGST + SGST** or **IGST** based on your state code vs the distributor's state code).
- Click **Submit Order Request** to send the order to the distributor (`submitted` status).

### 3.4 Orders (`/portal/orders`)
- Track your submitted, confirmed, dispatched, delivered, rejected, or cancelled orders.
- Inspect itemized pricing and FEFO batch allocations once confirmed.
- Cancel orders while they are still in `submitted` or `under_review` status.

### 3.5 GST Invoices (`/portal/invoices`)
- View all Tax Invoices and Credit Notes issued to your pharmacy, inspect itemized GST & batch details, click **Download PDF**, click **Print**, or use **Share / Copy**.

### 3.6 Unavailable Medicine Requests (`/portal/requests`)
- Submit requests for out-of-stock or unlisted medicines (name, salt, manufacturer, pack size, quantity, urgency, notes) and track distributor sourcing updates and quoted rates.

### 3.7 Summary (`/portal/reports`), Notifications (`/portal/notifications`) & Account Security (`/portal/security`)
- View your pharmacy's monthly billed purchase chart, delivered order counts, total invoiced, total paid, and current balance due under **Summary** (`/portal/reports`).
- Receive notifications when orders are confirmed, dispatched, delivered, rejected, cancelled, or invoiced, or when the distributor responds to a medicine request.
- Update your login password under **Security**.

---

## 4. End-to-End Order → Stock → Invoice → WhatsApp Flow

1. **Pharmacy** browses `/portal/catalogue`, adds in-stock items to `/portal/cart` *(stock untouched)*, and clicks **Submit Order Request** *(status: `submitted`)*.
2. **Distributor** opens `/distributor/orders`, reviews quantities, keeps **Auto-generate GST Invoice & prepare WhatsApp send on confirmation** enabled, and clicks **Confirm & Reserve FEFO Stock**:
   - FEFO reserves earliest-expiring non-expired batches.
   - An immutable GST Tax Invoice (`MEZ-YYYY-NNNN`) is generated automatically.
   - A green confirmation banner displays **Send Invoice to WhatsApp** addressed to the pharmacy's WhatsApp/phone number.
3. **Distributor** clicks **Dispatch & Deduct Stock** when shipping *(physical stock deducted and logged in Stock Movements)*, then **Mark Delivered** upon delivery.
4. **Distributor** records payments or issues credit notes under `/distributor/invoices` and tracks revenue, expiry, and receivables aging under `/distributor/reports`, while **Pharmacy** downloads/prints its PDF invoice under `/portal/invoices` and tracks its purchase summary under `/portal/reports`.
