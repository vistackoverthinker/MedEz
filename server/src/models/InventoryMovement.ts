import mongoose, { type Document, type Model, Schema } from "mongoose";
import { MOVEMENT_TYPES, type MovementType } from "@medez/shared";

export interface IInventoryMovement {
  medicineId: mongoose.Types.ObjectId;
  batchId: mongoose.Types.ObjectId;
  batchNumber: string;
  movementType: MovementType;
  quantityDelta: number;
  balanceAfter: number;
  referenceType?: string;
  referenceId?: string;
  reason: string;
  actorUserId: mongoose.Types.ObjectId | null;
  actorEmail?: string;
  createdAt: Date;
}

export type InventoryMovementDocument = IInventoryMovement & Document;

const inventoryMovementSchema = new Schema<IInventoryMovement>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: "Medicine", required: true },
    batchId: { type: Schema.Types.ObjectId, ref: "MedicineBatch", required: true },
    batchNumber: { type: String, required: true, uppercase: true, trim: true },
    movementType: { type: String, enum: MOVEMENT_TYPES, required: true },
    quantityDelta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    referenceType: { type: String, trim: true },
    referenceId: { type: String, trim: true },
    reason: { type: String, required: true, trim: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    actorEmail: { type: String, trim: true, lowercase: true }
  },
  {
    collection: "inventory_movements",
    timestamps: { createdAt: true, updatedAt: false }
  }
);

inventoryMovementSchema.index({ medicineId: 1, createdAt: -1 });
inventoryMovementSchema.index({ batchId: 1, createdAt: -1 });
inventoryMovementSchema.index({ movementType: 1, createdAt: -1 });

export const InventoryMovementModel: Model<IInventoryMovement> =
  mongoose.models.InventoryMovement ??
  mongoose.model<IInventoryMovement>("InventoryMovement", inventoryMovementSchema);
