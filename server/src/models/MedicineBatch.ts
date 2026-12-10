import mongoose, { type Document, type Model, Schema } from "mongoose";

export interface IMedicineBatch {
  medicineId: mongoose.Types.ObjectId;
  supplierId: mongoose.Types.ObjectId | null;
  batchNumber: string;
  manufactureDate: Date | null;
  expiryDate: Date;
  quantityReceived: number;
  quantityAvailable: number;
  quantityReserved: number;
  purchasePrice: number;
  mrp: number;
  salePrice: number;
  rackLocation?: string;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type MedicineBatchDocument = IMedicineBatch & Document;

const medicineBatchSchema = new Schema<IMedicineBatch>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: "Medicine", required: true },
    supplierId: { type: Schema.Types.ObjectId, ref: "Supplier", default: null },
    batchNumber: { type: String, required: true, uppercase: true, trim: true },
    manufactureDate: { type: Date, default: null },
    expiryDate: { type: Date, required: true },
    quantityReceived: { type: Number, required: true, min: 1 },
    quantityAvailable: { type: Number, required: true, min: 0 },
    quantityReserved: { type: Number, required: true, min: 0, default: 0 },
    purchasePrice: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, required: true, min: 0 },
    rackLocation: { type: String, trim: true },
    notes: { type: String, trim: true },
    isActive: { type: Boolean, default: true }
  },
  {
    collection: "medicine_batches",
    timestamps: true
  }
);

medicineBatchSchema.index({ medicineId: 1, batchNumber: 1 }, { unique: true });
medicineBatchSchema.index({ medicineId: 1, expiryDate: 1, isActive: 1 });
medicineBatchSchema.index({ expiryDate: 1 });

export const MedicineBatchModel: Model<IMedicineBatch> =
  mongoose.models.MedicineBatch ??
  mongoose.model<IMedicineBatch>("MedicineBatch", medicineBatchSchema);
