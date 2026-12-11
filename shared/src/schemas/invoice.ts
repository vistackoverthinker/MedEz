import { z } from "zod";
import { INVOICE_STATUSES, type InvoiceStatus } from "../constants/domain.js";
import type { WhatsAppSharePayload } from "../utils/whatsapp.js";

export const INVOICE_DOCUMENT_TYPES = ["tax_invoice", "credit_note"] as const;
export type InvoiceDocumentType = (typeof INVOICE_DOCUMENT_TYPES)[number];

export const PAYMENT_MODES = [
  "cash",
  "upi",
  "neft_rtgs",
  "cheque",
  "card",
  "adjustment"
] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const generateInvoiceSchema = z.object({
  orderId: z.string().trim().min(1, "Order ID is required"),
  notes: z.string().trim().max(500).optional().or(z.literal(""))
});
export type GenerateInvoiceInput = z.infer<typeof generateInvoiceSchema>;

export const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive("Payment amount must be greater than zero"),
  paymentMode: z.enum(PAYMENT_MODES),
  referenceNumber: z.string().trim().max(100).optional().or(z.literal("")),
  paymentDate: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().max(400).optional().or(z.literal(""))
});
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export const cancelInvoiceSchema = z.object({
  reason: z.string().trim().min(3, "Cancellation reason is required").max(400),
  issueCreditNote: z.boolean().default(true)
});
export type CancelInvoiceInput = z.infer<typeof cancelInvoiceSchema>;

export const invoiceListQuerySchema = z.object({
  status: z.enum(INVOICE_STATUSES).optional(),
  documentType: z.enum(INVOICE_DOCUMENT_TYPES).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});
export type InvoiceListQuery = z.infer<typeof invoiceListQuerySchema>;

export interface InvoiceClientSnapshot {
  clientCode: string;
  pharmacyName: string;
  legalName: string;
  ownerName: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  gstin: string;
  drugLicenseNumber: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
}

export interface InvoiceSupplierSnapshot {
  companyName: string;
  legalName: string;
  gstin: string;
  drugLicenseForm20B: string;
  drugLicenseForm21B: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  phone: string;
  email: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
  termsAndConditions: string;
}

export interface InvoiceItemView {
  id: string;
  medicineId: string;
  medicineSku: string;
  medicineName: string;
  genericName: string;
  packSize: string;
  unit: string;
  hsnCode: string;
  gstRate: number;
  quantity: number;
  unitPrice: number;
  taxableAmount: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  batchAllocations: Array<{
    batchNumber: string;
    expiryDate: string;
    quantity: number;
  }>;
}

export interface PaymentView {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  paymentMode: PaymentMode;
  referenceNumber: string;
  paymentDate: string;
  notes: string;
  recordedByEmail: string;
  createdAt: string;
}

export interface InvoiceSummaryView {
  id: string;
  invoiceNumber: string;
  documentType: InvoiceDocumentType;
  orderId: string;
  orderNumber: string;
  originalInvoiceId: string | null;
  originalInvoiceNumber: string | null;
  clientId: string;
  clientSnapshot: InvoiceClientSnapshot;
  isIntraState: boolean;
  taxableSubtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTaxAmount: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  status: InvoiceStatus;
  issuedAt: string;
  dueDate: string | null;
  cancelledAt: string | null;
  cancellationReason: string;
  itemCount: number;
  whatsappShare: WhatsAppSharePayload;
}

export interface InvoiceDetailView extends InvoiceSummaryView {
  supplierSnapshot: InvoiceSupplierSnapshot;
  items: InvoiceItemView[];
  payments: PaymentView[];
}
