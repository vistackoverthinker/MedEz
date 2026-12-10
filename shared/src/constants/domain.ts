export const USER_ROLES = ["distributor_admin", "pharmacy_client"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ORDER_STATUSES = [
  "submitted",
  "under_review",
  "confirmed",
  "dispatched",
  "delivered",
  "cancelled",
  "rejected"
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const INVOICE_STATUSES = [
  "issued",
  "partially_paid",
  "paid",
  "cancelled",
  "credit_note"
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const GST_RATES = [0, 5, 12, 18, 28] as const;
export type GstRate = (typeof GST_RATES)[number];

export const GUJARAT_STATE_CODE = "24";
