import mongoose, { type ClientSession } from "mongoose";
import { InventoryMovementModel } from "../../models/InventoryMovement.js";
import { MedicineBatchModel } from "../../models/MedicineBatch.js";
import { AppError } from "../../utils/errors.js";

export interface FefoCandidateBatch {
  id: string;
  batchNumber: string;
  expiryDate: Date;
  quantityAvailable: number;
  quantityReserved: number;
  salePrice: number;
  isActive: boolean;
}

export interface FefoAllocationSlice {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  unitSalePrice: number;
}

export interface FefoAllocationResult {
  allocations: FefoAllocationSlice[];
  totalAllocated: number;
  shortfall: number;
}

/**
 * Pure FEFO allocation algorithm:
 * - Excludes inactive or expired batches (expiryDate <= now)
 * - Uses sellable quantity (quantityAvailable - quantityReserved)
 * - Orders earliest expiryDate first, breaking ties deterministically by batch ID
 */
export function computeFefoAllocation(
  batches: FefoCandidateBatch[],
  requestedQuantity: number,
  now: Date = new Date()
): FefoAllocationResult {
  if (requestedQuantity <= 0) {
    return { allocations: [], totalAllocated: 0, shortfall: 0 };
  }

  const eligible = batches
    .filter((b) => {
      const sellable = b.quantityAvailable - b.quantityReserved;
      return b.isActive && b.expiryDate.getTime() > now.getTime() && sellable > 0;
    })
    .sort((a, b) => {
      const diff = a.expiryDate.getTime() - b.expiryDate.getTime();
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });

  let remaining = requestedQuantity;
  const allocations: FefoAllocationSlice[] = [];

  for (const batch of eligible) {
    if (remaining <= 0) break;
    const sellable = batch.quantityAvailable - batch.quantityReserved;
    const take = Math.min(sellable, remaining);
    if (take > 0) {
      allocations.push({
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate.toISOString(),
        quantity: take,
        unitSalePrice: batch.salePrice
      });
      remaining -= take;
    }
  }

  return {
    allocations,
    totalAllocated: requestedQuantity - remaining,
    shortfall: remaining
  };
}

export async function previewFefoForMedicine(
  medicineId: string,
  requestedQuantity: number
): Promise<FefoAllocationResult> {
  if (!mongoose.isValidObjectId(medicineId)) {
    throw new AppError(400, "INVALID_MEDICINE_ID", "Invalid medicine ID");
  }

  const now = new Date();
  const batches = await MedicineBatchModel.find({
    medicineId: new mongoose.Types.ObjectId(medicineId),
    isActive: true,
    expiryDate: { $gt: now },
    quantityAvailable: { $gt: 0 }
  })
    .sort({ expiryDate: 1, _id: 1 })
    .lean();

  const candidates: FefoCandidateBatch[] = batches.map((b) => ({
    id: String(b._id),
    batchNumber: b.batchNumber,
    expiryDate: b.expiryDate,
    quantityAvailable: b.quantityAvailable,
    quantityReserved: b.quantityReserved,
    salePrice: b.salePrice,
    isActive: b.isActive
  }));

  return computeFefoAllocation(candidates, requestedQuantity, now);
}

export async function deductStockWithFefoInSession(params: {
  session: ClientSession;
  medicineId: string;
  requestedQuantity: number;
  referenceType: "order" | "invoice" | "manual";
  referenceId: string;
  reason: string;
  actorUserId?: string | null;
  actorEmail?: string;
}): Promise<FefoAllocationSlice[]> {
  const now = new Date();
  const batches = await MedicineBatchModel.find({
    medicineId: new mongoose.Types.ObjectId(params.medicineId),
    isActive: true,
    expiryDate: { $gt: now },
    quantityAvailable: { $gt: 0 }
  })
    .sort({ expiryDate: 1, _id: 1 })
    .session(params.session);

  const candidates: FefoCandidateBatch[] = batches.map((b) => ({
    id: String(b._id),
    batchNumber: b.batchNumber,
    expiryDate: b.expiryDate,
    quantityAvailable: b.quantityAvailable,
    quantityReserved: b.quantityReserved,
    salePrice: b.salePrice,
    isActive: b.isActive
  }));

  const result = computeFefoAllocation(candidates, params.requestedQuantity, now);
  if (result.shortfall > 0) {
    throw new AppError(
      409,
      "INSUFFICIENT_VALID_STOCK",
      `Insufficient non-expired stock (requested ${params.requestedQuantity}, available ${result.totalAllocated})`
    );
  }

  for (const slice of result.allocations) {
    const updated = await MedicineBatchModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(slice.batchId),
        quantityAvailable: { $gte: slice.quantity }
      },
      { $inc: { quantityAvailable: -slice.quantity } },
      { new: true, session: params.session }
    );

    if (!updated) {
      throw new AppError(
        409,
        "CONCURRENT_STOCK_CONFLICT",
        `Stock changed concurrently for batch ${slice.batchNumber}`
      );
    }

    await InventoryMovementModel.create(
      [
        {
          medicineId: new mongoose.Types.ObjectId(params.medicineId),
          batchId: updated._id,
          batchNumber: updated.batchNumber,
          movementType: "order_deduct",
          quantityDelta: -slice.quantity,
          balanceAfter: updated.quantityAvailable,
          referenceType: params.referenceType,
          referenceId: params.referenceId,
          reason: params.reason,
          actorUserId: params.actorUserId ? new mongoose.Types.ObjectId(params.actorUserId) : null,
          actorEmail: params.actorEmail
        }
      ],
      { session: params.session }
    );
  }

  return result.allocations;
}
