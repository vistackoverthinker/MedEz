import mongoose, { type Document, type Model, Schema } from "mongoose";
import { ORDER_STATUSES, type OrderStatus } from "@medez/shared";

export interface IOrder {
  orderNumber: string;
  clientId: mongoose.Types.ObjectId;
  clientCode: string;
  pharmacyName: string;
  placedByUserId: mongoose.Types.ObjectId;
  placedByEmail: string;
  status: OrderStatus;
  subtotal: number;
  estimatedTaxTotal: number;
  estimatedGrandTotal: number;
  clientNotes?: string;
  distributorNotes?: string;
  itemCount: number;
  confirmedAt: Date | null;
  dispatchedAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  rejectedAt: Date | null;
  reviewedByUserId: mongoose.Types.ObjectId | null;
  reviewedByEmail?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type OrderDocument = IOrder & Document;

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    clientCode: { type: String, required: true, uppercase: true, trim: true },
    pharmacyName: { type: String, required: true, trim: true },
    placedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    placedByEmail: { type: String, required: true, trim: true, lowercase: true },
    status: { type: String, enum: ORDER_STATUSES, default: "submitted" },
    subtotal: { type: Number, required: true, min: 0 },
    estimatedTaxTotal: { type: Number, required: true, min: 0 },
    estimatedGrandTotal: { type: Number, required: true, min: 0 },
    clientNotes: { type: String, trim: true },
    distributorNotes: { type: String, trim: true },
    itemCount: { type: Number, required: true, min: 1 },
    confirmedAt: { type: Date, default: null },
    dispatchedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedByEmail: { type: String, trim: true, lowercase: true }
  },
  {
    collection: "orders",
    timestamps: true
  }
);

orderSchema.index({ clientId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export const OrderModel: Model<IOrder> =
  mongoose.models.Order ?? mongoose.model<IOrder>("Order", orderSchema);
