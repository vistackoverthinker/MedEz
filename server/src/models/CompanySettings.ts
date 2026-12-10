import mongoose, { type Document, type Model, Schema } from "mongoose";
import { GUJARAT_STATE_CODE } from "@medez/shared";

export interface ICompanySettings {
  singletonKey: string;
  companyName: string;
  legalName: string;
  gstin?: string;
  drugLicenseForm20B?: string;
  drugLicenseForm21B?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  phone: string;
  email: string;
  invoicePrefix: string;
  creditNotePrefix: string;
  defaultLowStockThreshold: number;
  nearExpiryDays: number;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  branch?: string;
  termsAndConditions?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CompanySettingsDocument = ICompanySettings & Document;

const companySettingsSchema = new Schema<ICompanySettings>(
  {
    singletonKey: {
      type: String,
      default: "primary",
      unique: true,
      immutable: true
    },
    companyName: { type: String, required: true, trim: true },
    legalName: { type: String, required: true, trim: true },
    gstin: { type: String, trim: true, uppercase: true },
    drugLicenseForm20B: { type: String, trim: true },
    drugLicenseForm21B: { type: String, trim: true },
    addressLine1: { type: String, required: true, trim: true },
    addressLine2: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true, default: "Gujarat" },
    stateCode: { type: String, required: true, trim: true, default: GUJARAT_STATE_CODE },
    pincode: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    invoicePrefix: { type: String, required: true, trim: true, uppercase: true, default: "MEZ" },
    creditNotePrefix: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      default: "MEZ-CN"
    },
    defaultLowStockThreshold: { type: Number, required: true, min: 0, default: 20 },
    nearExpiryDays: { type: Number, required: true, min: 1, max: 365, default: 90 },
    bankName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifscCode: { type: String, trim: true, uppercase: true },
    branch: { type: String, trim: true },
    termsAndConditions: { type: String, trim: true }
  },
  {
    collection: "company_settings",
    timestamps: true
  }
);

export const CompanySettingsModel: Model<ICompanySettings> =
  mongoose.models.CompanySettings ??
  mongoose.model<ICompanySettings>("CompanySettings", companySettingsSchema);
