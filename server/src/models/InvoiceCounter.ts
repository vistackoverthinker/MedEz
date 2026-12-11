import mongoose, { type Document, type Model, Schema } from "mongoose";

export interface IInvoiceCounter {
  counterKey: string;
  prefix: string;
  seq: number;
  updatedAt: Date;
}

export type InvoiceCounterDocument = IInvoiceCounter & Document;

const invoiceCounterSchema = new Schema<IInvoiceCounter>(
  {
    counterKey: { type: String, required: true, unique: true, trim: true },
    prefix: { type: String, required: true, trim: true, uppercase: true },
    seq: { type: Number, required: true, default: 0, min: 0 }
  },
  {
    collection: "invoice_counters",
    timestamps: { createdAt: false, updatedAt: true }
  }
);

export const InvoiceCounterModel: Model<IInvoiceCounter> =
  mongoose.models.InvoiceCounter ??
  mongoose.model<IInvoiceCounter>("InvoiceCounter", invoiceCounterSchema);
