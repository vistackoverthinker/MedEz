import mongoose, { type Document, type Model, Schema } from "mongoose";
import {
  MEDICINE_REQUEST_STATUSES,
  MEDICINE_REQUEST_URGENCIES,
  type MedicineRequestStatus,
  type MedicineRequestUrgency
} from "@medez/shared";

export interface IMedicineRequest {
  requestNumber: string;
  clientId: mongoose.Types.ObjectId;
  clientCode: string;
  pharmacyName: string;
  requestedByUserId: mongoose.Types.ObjectId;
  requestedByEmail: string;
  medicineId: mongoose.Types.ObjectId | null;
  requestedMedicineName: string;
  genericName?: string;
  manufacturer?: string;
  packSize?: string;
  requestedQuantity: number;
  urgency: MedicineRequestUrgency;
  notes?: string;
  status: MedicineRequestStatus;
  distributorResponse?: string;
  expectedAvailabilityDate: Date | null;
  quotedUnitPrice: number | null;
  respondedByUserId: mongoose.Types.ObjectId | null;
  respondedByEmail?: string;
  respondedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type MedicineRequestDocument = IMedicineRequest & Document;

const medicineRequestSchema = new Schema<IMedicineRequest>(
  {
    requestNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    clientCode: { type: String, required: true, uppercase: true, trim: true },
    pharmacyName: { type: String, required: true, trim: true },
    requestedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    requestedByEmail: { type: String, required: true, trim: true, lowercase: true },
    medicineId: { type: Schema.Types.ObjectId, ref: "Medicine", default: null },
    requestedMedicineName: { type: String, required: true, trim: true },
    genericName: { type: String, trim: true },
    manufacturer: { type: String, trim: true },
    packSize: { type: String, trim: true },
    requestedQuantity: { type: Number, required: true, min: 1 },
    urgency: { type: String, enum: MEDICINE_REQUEST_URGENCIES, default: "normal" },
    notes: { type: String, trim: true },
    status: { type: String, enum: MEDICINE_REQUEST_STATUSES, default: "pending" },
    distributorResponse: { type: String, trim: true },
    expectedAvailabilityDate: { type: Date, default: null },
    quotedUnitPrice: { type: Number, min: 0, default: null },
    respondedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    respondedByEmail: { type: String, trim: true, lowercase: true },
    respondedAt: { type: Date, default: null }
  },
  {
    collection: "medicine_requests",
    timestamps: true
  }
);

medicineRequestSchema.index({ clientId: 1, createdAt: -1 });
medicineRequestSchema.index({ status: 1, createdAt: -1 });

export const MedicineRequestModel: Model<IMedicineRequest> =
  mongoose.models.MedicineRequest ??
  mongoose.model<IMedicineRequest>("MedicineRequest", medicineRequestSchema);
