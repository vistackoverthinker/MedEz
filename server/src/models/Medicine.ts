import mongoose, { type Document, type Model, Schema } from "mongoose";
import {
  DOSAGE_FORMS,
  GST_RATES,
  MEDICINE_UNITS,
  SCHEDULE_TYPES,
  type DosageForm,
  type GstRate,
  type MedicineUnit,
  type ScheduleType
} from "@medez/shared";

export interface IMedicine {
  sku: string;
  name: string;
  genericName: string;
  manufacturer: string;
  dosageForm: DosageForm;
  packSize: string;
  unit: MedicineUnit;
  hsnCode: string;
  gstRate: GstRate;
  scheduleType: ScheduleType;
  lowStockThreshold: number | null;
  mrp: number;
  defaultSalePrice: number;
  requiresColdChain: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type MedicineDocument = IMedicine & Document;

const medicineSchema = new Schema<IMedicine>(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    genericName: { type: String, required: true, trim: true },
    manufacturer: { type: String, required: true, trim: true },
    dosageForm: { type: String, enum: DOSAGE_FORMS, required: true },
    packSize: { type: String, required: true, trim: true },
    unit: { type: String, enum: MEDICINE_UNITS, required: true },
    hsnCode: { type: String, required: true, trim: true },
    gstRate: { type: Number, enum: GST_RATES, required: true },
    scheduleType: { type: String, enum: SCHEDULE_TYPES, default: "H" },
    lowStockThreshold: { type: Number, min: 0, default: null },
    mrp: { type: Number, required: true, min: 0 },
    defaultSalePrice: { type: Number, required: true, min: 0 },
    requiresColdChain: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true }
  },
  {
    collection: "medicines",
    timestamps: true
  }
);

medicineSchema.index({ name: 1, genericName: 1, manufacturer: 1 });
medicineSchema.index({ isActive: 1 });

export const MedicineModel: Model<IMedicine> =
  mongoose.models.Medicine ?? mongoose.model<IMedicine>("Medicine", medicineSchema);
