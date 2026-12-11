import mongoose, { type Document, type Model, Schema } from "mongoose";

export interface IClientPricing {
  clientId: mongoose.Types.ObjectId;
  medicineId: mongoose.Types.ObjectId;
  customPrice: number;
  notes?: string;
  isActive: boolean;
  updatedByUserId: mongoose.Types.ObjectId | null;
  updatedByEmail?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ClientPricingDocument = IClientPricing & Document;

const clientPricingSchema = new Schema<IClientPricing>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    medicineId: { type: Schema.Types.ObjectId, ref: "Medicine", required: true },
    customPrice: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    updatedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedByEmail: { type: String, trim: true, lowercase: true }
  },
  {
    collection: "client_pricing",
    timestamps: true
  }
);

clientPricingSchema.index({ clientId: 1, medicineId: 1 }, { unique: true });
clientPricingSchema.index({ clientId: 1, isActive: 1 });

export const ClientPricingModel: Model<IClientPricing> =
  mongoose.models.ClientPricing ??
  mongoose.model<IClientPricing>("ClientPricing", clientPricingSchema);
