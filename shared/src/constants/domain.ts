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

export const MEDICINE_UNITS = [
  "strip",
  "bottle",
  "vial",
  "tube",
  "box",
  "pack",
  "piece",
  "sachet"
] as const;
export type MedicineUnit = (typeof MEDICINE_UNITS)[number];

export const DOSAGE_FORMS = [
  "Tablet",
  "Capsule",
  "Syrup",
  "Injection",
  "Ointment",
  "Drops",
  "Powder",
  "Inhaler",
  "Other"
] as const;
export type DosageForm = (typeof DOSAGE_FORMS)[number];

export const SCHEDULE_TYPES = ["OTC", "H", "H1", "X", "G"] as const;
export type ScheduleType = (typeof SCHEDULE_TYPES)[number];

export const MOVEMENT_TYPES = [
  "purchase_in",
  "csv_import",
  "order_reserve",
  "order_release",
  "order_deduct",
  "adjustment_in",
  "adjustment_out",
  "return_in",
  "expired_writeoff"
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const MANUAL_ADJUSTMENT_TYPES = [
  "adjustment_in",
  "adjustment_out",
  "return_in",
  "expired_writeoff"
] as const;
export type ManualAdjustmentType = (typeof MANUAL_ADJUSTMENT_TYPES)[number];

export const BATCH_STATUSES = ["healthy", "near_expiry", "expired", "depleted"] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export const STOCK_STATUSES = ["in_stock", "low_stock", "out_of_stock"] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];
