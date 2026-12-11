import mongoose, { type Document, type Model, Schema } from "mongoose";

export interface IInvoiceItem {
  invoiceId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  medicineId: mongoose.Types.ObjectId;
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
    expiryDate: Date;
    quantity: number;
  }>;
  createdAt: Date;
}

export type InvoiceItemDocument = IInvoiceItem & Document;

const invoiceBatchSubSchema = new Schema(
  {
    batchNumber: { type: String, required: true, uppercase: true, trim: true },
    expiryDate: { type: Date, required: true },
    quantity: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const invoiceItemSchema = new Schema<IInvoiceItem>(
  {
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    medicineId: { type: Schema.Types.ObjectId, ref: "Medicine", required: true },
    medicineSku: { type: String, required: true, uppercase: true, trim: true },
    medicineName: { type: String, required: true, trim: true },
    genericName: { type: String, required: true, trim: true },
    packSize: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true },
    hsnCode: { type: String, required: true, trim: true },
    gstRate: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    cgstRate: { type: Number, required: true, min: 0 },
    sgstRate: { type: Number, required: true, min: 0 },
    igstRate: { type: Number, required: true, min: 0 },
    cgstAmount: { type: Number, required: true, min: 0 },
    sgstAmount: { type: Number, required: true, min: 0 },
    igstAmount: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    batchAllocations: { type: [invoiceBatchSubSchema], default: [] }
  },
  {
    collection: "invoice_items",
    timestamps: { createdAt: true, updatedAt: false }
  }
);

invoiceItemSchema.index({ invoiceId: 1 });
invoiceItemSchema.index({ clientId: 1, invoiceId: 1 });

export const InvoiceItemModel: Model<IInvoiceItem> =
  mongoose.models.InvoiceItem ?? mongoose.model<IInvoiceItem>("InvoiceItem", invoiceItemSchema);
