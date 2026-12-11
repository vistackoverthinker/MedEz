import mongoose, { type Document, type Model, Schema } from "mongoose";
import { GUJARAT_STATE_CODE } from "@medez/shared";

export interface IClient {
  clientCode: string;
  pharmacyName: string;
  legalName?: string;
  ownerName: string;
  phone: string;
  whatsappNumber?: string;
  email: string;
  gstin?: string;
  drugLicenseNumber: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  creditLimit: number;
  paymentTermsDays: number;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type ClientDocument = IClient & Document;

const clientSchema = new Schema<IClient>(
  {
    clientCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    pharmacyName: { type: String, required: true, trim: true },
    legalName: { type: String, trim: true },
    ownerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsappNumber: { type: String, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    gstin: { type: String, trim: true, uppercase: true },
    drugLicenseNumber: { type: String, required: true, trim: true },
    addressLine1: { type: String, required: true, trim: true },
    addressLine2: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true, default: "Gujarat" },
    stateCode: { type: String, required: true, trim: true, default: GUJARAT_STATE_CODE },
    pincode: { type: String, required: true, trim: true },
    creditLimit: { type: Number, required: true, min: 0, default: 0 },
    paymentTermsDays: { type: Number, required: true, min: 0, max: 365, default: 30 },
    notes: { type: String, trim: true },
    isActive: { type: Boolean, default: true }
  },
  {
    collection: "clients",
    timestamps: true
  }
);

clientSchema.index({ pharmacyName: 1, city: 1 });
clientSchema.index({ isActive: 1 });

export const ClientModel: Model<IClient> =
  mongoose.models.Client ?? mongoose.model<IClient>("Client", clientSchema);
