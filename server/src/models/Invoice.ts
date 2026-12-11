import mongoose, { type Document, type Model, Schema } from "mongoose";
import {
  INVOICE_DOCUMENT_TYPES,
  INVOICE_STATUSES,
  type InvoiceClientSnapshot,
  type InvoiceDocumentType,
  type InvoiceStatus,
  type InvoiceSupplierSnapshot
} from "@medez/shared";

export interface IInvoice {
  invoiceNumber: string;
  documentType: InvoiceDocumentType;
  orderId: mongoose.Types.ObjectId;
  orderNumber: string;
  originalInvoiceId: mongoose.Types.ObjectId | null;
  originalInvoiceNumber: string | null;
  clientId: mongoose.Types.ObjectId;
  clientSnapshot: InvoiceClientSnapshot;
  supplierSnapshot: InvoiceSupplierSnapshot;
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
  itemCount: number;
  issuedAt: Date;
  dueDate: Date | null;
  cancelledAt: Date | null;
  cancellationReason?: string;
  notes?: string;
  issuedByUserId: mongoose.Types.ObjectId;
  issuedByEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

export type InvoiceDocument = IInvoice & Document;

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    documentType: { type: String, enum: INVOICE_DOCUMENT_TYPES, default: "tax_invoice" },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    orderNumber: { type: String, required: true, uppercase: true, trim: true },
    originalInvoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", default: null },
    originalInvoiceNumber: { type: String, default: null },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    clientSnapshot: { type: Schema.Types.Mixed, required: true },
    supplierSnapshot: { type: Schema.Types.Mixed, required: true },
    isIntraState: { type: Boolean, required: true },
    taxableSubtotal: { type: Number, required: true, min: 0 },
    cgstTotal: { type: Number, required: true, min: 0 },
    sgstTotal: { type: Number, required: true, min: 0 },
    igstTotal: { type: Number, required: true, min: 0 },
    totalTaxAmount: { type: Number, required: true, min: 0 },
    roundOff: { type: Number, required: true, default: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, required: true, min: 0, default: 0 },
    balanceDue: { type: Number, required: true, min: 0 },
    status: { type: String, enum: INVOICE_STATUSES, default: "issued" },
    itemCount: { type: Number, required: true, min: 1 },
    issuedAt: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, trim: true },
    notes: { type: String, trim: true },
    issuedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    issuedByEmail: { type: String, required: true, trim: true, lowercase: true }
  },
  {
    collection: "invoices",
    timestamps: true
  }
);

invoiceSchema.index({ clientId: 1, issuedAt: -1 });
invoiceSchema.index({ orderId: 1, documentType: 1 });
invoiceSchema.index({ status: 1, issuedAt: -1 });

export const InvoiceModel: Model<IInvoice> =
  mongoose.models.Invoice ?? mongoose.model<IInvoice>("Invoice", invoiceSchema);
