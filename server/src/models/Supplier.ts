import mongoose, { type Document, type Model, Schema } from "mongoose";

export interface ISupplier {
  name: string;
  gstin?: string;
  drugLicenseNumber?: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type SupplierDocument = ISupplier & Document;

const supplierSchema = new Schema<ISupplier>(
  {
    name: { type: String, required: true, trim: true },
    gstin: { type: String, trim: true, uppercase: true },
    drugLicenseNumber: { type: String, trim: true },
    contactPerson: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    stateCode: { type: String, trim: true },
    isActive: { type: Boolean, default: true }
  },
  {
    collection: "suppliers",
    timestamps: true
  }
);

supplierSchema.index({ name: 1 });
supplierSchema.index({ isActive: 1 });

export const SupplierModel: Model<ISupplier> =
  mongoose.models.Supplier ?? mongoose.model<ISupplier>("Supplier", supplierSchema);
