import mongoose, { type Document, type Model, Schema } from "mongoose";
import { PAYMENT_MODES, type PaymentMode } from "@medez/shared";

export interface IPayment {
  invoiceId: mongoose.Types.ObjectId;
  invoiceNumber: string;
  clientId: mongoose.Types.ObjectId;
  amount: number;
  paymentMode: PaymentMode;
  referenceNumber?: string;
  paymentDate: Date;
  notes?: string;
  recordedByUserId: mongoose.Types.ObjectId;
  recordedByEmail: string;
  createdAt: Date;
}

export type PaymentDocument = IPayment & Document;

const paymentSchema = new Schema<IPayment>(
  {
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
    invoiceNumber: { type: String, required: true, uppercase: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMode: { type: String, enum: PAYMENT_MODES, required: true },
    referenceNumber: { type: String, trim: true },
    paymentDate: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true },
    recordedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recordedByEmail: { type: String, required: true, trim: true, lowercase: true }
  },
  {
    collection: "payments",
    timestamps: { createdAt: true, updatedAt: false }
  }
);

paymentSchema.index({ invoiceId: 1, createdAt: -1 });
paymentSchema.index({ clientId: 1, paymentDate: -1 });

export const PaymentModel: Model<IPayment> =
  mongoose.models.Payment ?? mongoose.model<IPayment>("Payment", paymentSchema);
