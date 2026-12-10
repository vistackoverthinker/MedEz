import mongoose from "mongoose";
import type { InventoryMovementItem, MovementQuery } from "@medez/shared";
import { InventoryMovementModel } from "../../models/InventoryMovement.js";
import { AppError } from "../../utils/errors.js";

export async function listInventoryMovements(query: MovementQuery): Promise<{
  items: InventoryMovementItem[];
  total: number;
  page: number;
  limit: number;
}> {
  const filter: Record<string, unknown> = {};

  if (query.medicineId) {
    if (!mongoose.isValidObjectId(query.medicineId)) {
      throw new AppError(400, "INVALID_MEDICINE_ID", "Invalid medicineId filter");
    }
    filter.medicineId = new mongoose.Types.ObjectId(query.medicineId);
  }
  if (query.batchId) {
    if (!mongoose.isValidObjectId(query.batchId)) {
      throw new AppError(400, "INVALID_BATCH_ID", "Invalid batchId filter");
    }
    filter.batchId = new mongoose.Types.ObjectId(query.batchId);
  }
  if (query.movementType) {
    filter.movementType = query.movementType;
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    InventoryMovementModel.find(filter)
      .populate("medicineId", "name sku")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    InventoryMovementModel.countDocuments(filter)
  ]);

  const items: InventoryMovementItem[] = docs.map((doc) => {
    const med = doc.medicineId as unknown as { _id: unknown; name?: string; sku?: string } | null;
    return {
      id: String(doc._id),
      medicineId: med ? String(med._id) : String(doc.medicineId),
      medicineName: med?.name ?? "Unknown Medicine",
      medicineSku: med?.sku ?? "",
      batchId: String(doc.batchId),
      batchNumber: doc.batchNumber,
      movementType: doc.movementType,
      quantityDelta: doc.quantityDelta,
      balanceAfter: doc.balanceAfter,
      referenceType: doc.referenceType,
      referenceId: doc.referenceId,
      reason: doc.reason,
      actorEmail: doc.actorEmail,
      createdAt: doc.createdAt.toISOString()
    };
  });

  return {
    items,
    total,
    page: query.page,
    limit: query.limit
  };
}
