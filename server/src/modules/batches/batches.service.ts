import mongoose from "mongoose";
import {
  getBatchStatus,
  getDaysUntilExpiry,
  type AdjustBatchStockInput,
  type BatchListItem,
  type BatchQuery,
  type CreateBatchInput
} from "@medez/shared";
import { AuditLogModel } from "../../models/AuditLog.js";
import { InventoryMovementModel } from "../../models/InventoryMovement.js";
import { MedicineModel } from "../../models/Medicine.js";
import { MedicineBatchModel } from "../../models/MedicineBatch.js";
import { SupplierModel } from "../../models/Supplier.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { runInTransaction } from "../../utils/transaction.js";
import type { RequestMeta } from "../auth/auth.service.js";
import { getInventoryThresholds } from "../medicines/medicines.service.js";

export async function listBatches(query: BatchQuery): Promise<{
  items: BatchListItem[];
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

  const [{ nearExpiryDays }, batches] = await Promise.all([
    getInventoryThresholds(),
    MedicineBatchModel.find(filter)
      .populate("medicineId", "name sku")
      .populate("supplierId", "name")
      .sort({ expiryDate: 1, createdAt: -1 })
      .lean()
  ]);

  const now = new Date();
  let items: BatchListItem[] = batches.map((batch) => {
    const med = batch.medicineId as unknown as { _id: unknown; name?: string; sku?: string } | null;
    const sup = batch.supplierId as unknown as { _id: unknown; name?: string } | null;
    const status = getBatchStatus(batch.expiryDate, batch.quantityAvailable, nearExpiryDays, now);
    const daysUntilExpiry = getDaysUntilExpiry(batch.expiryDate, now);

    return {
      id: String(batch._id),
      medicineId: med ? String(med._id) : String(batch.medicineId),
      medicineName: med?.name ?? "Unknown Medicine",
      medicineSku: med?.sku ?? "",
      supplierId: sup ? String(sup._id) : null,
      supplierName: sup?.name ?? null,
      batchNumber: batch.batchNumber,
      manufactureDate: batch.manufactureDate ? batch.manufactureDate.toISOString() : null,
      expiryDate: batch.expiryDate.toISOString(),
      daysUntilExpiry,
      quantityReceived: batch.quantityReceived,
      quantityAvailable: batch.quantityAvailable,
      quantityReserved: batch.quantityReserved,
      sellableQuantity: Math.max(0, batch.quantityAvailable - batch.quantityReserved),
      purchasePrice: batch.purchasePrice,
      mrp: batch.mrp,
      salePrice: batch.salePrice,
      rackLocation: batch.rackLocation ?? "",
      notes: batch.notes ?? "",
      isActive: batch.isActive,
      status,
      createdAt: batch.createdAt.toISOString()
    };
  });

  if (query.status) {
    items = items.filter((b) => b.status === query.status);
  }
  if (query.search) {
    const term = query.search.toLowerCase();
    items = items.filter(
      (b) =>
        b.batchNumber.toLowerCase().includes(term) ||
        b.medicineName.toLowerCase().includes(term) ||
        b.medicineSku.toLowerCase().includes(term)
    );
  }

  const total = items.length;
  const start = (query.page - 1) * query.limit;
  return {
    items: items.slice(start, start + query.limit),
    total,
    page: query.page,
    limit: query.limit
  };
}

export async function createBatch(
  input: CreateBatchInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
) {
  if (!mongoose.isValidObjectId(input.medicineId)) {
    throw new AppError(400, "INVALID_MEDICINE_ID", "Invalid medicine ID");
  }

  const medicine = await MedicineModel.findById(input.medicineId).select("sku name").lean();
  if (!medicine) {
    throw new AppError(404, "MEDICINE_NOT_FOUND", "Referenced medicine does not exist");
  }

  let supplierObjectId: mongoose.Types.ObjectId | null = null;
  if (input.supplierId) {
    if (!mongoose.isValidObjectId(input.supplierId)) {
      throw new AppError(400, "INVALID_SUPPLIER_ID", "Invalid supplier ID");
    }
    const supplier = await SupplierModel.findById(input.supplierId).select("_id").lean();
    if (!supplier) {
      throw new AppError(404, "SUPPLIER_NOT_FOUND", "Referenced supplier does not exist");
    }
    supplierObjectId = supplier._id;
  }

  const existingBatch = await MedicineBatchModel.findOne({
    medicineId: medicine._id,
    batchNumber: input.batchNumber.toUpperCase()
  })
    .select("_id")
    .lean();

  if (existingBatch) {
    throw new AppError(
      409,
      "BATCH_EXISTS",
      `Batch ${input.batchNumber.toUpperCase()} already exists for ${medicine.name}`
    );
  }

  return runInTransaction(async (session) => {
    const [batch] = await MedicineBatchModel.create(
      [
        {
          medicineId: medicine._id,
          supplierId: supplierObjectId,
          batchNumber: input.batchNumber.toUpperCase(),
          manufactureDate: input.manufactureDate ? new Date(input.manufactureDate) : null,
          expiryDate: new Date(input.expiryDate),
          quantityReceived: input.quantityReceived,
          quantityAvailable: input.quantityReceived,
          quantityReserved: 0,
          purchasePrice: input.purchasePrice,
          mrp: input.mrp,
          salePrice: input.salePrice,
          rackLocation: input.rackLocation || undefined,
          notes: input.notes || undefined,
          isActive: true
        }
      ],
      { session }
    );

    if (!batch) {
      throw new Error("Failed to create batch");
    }

    await InventoryMovementModel.create(
      [
        {
          medicineId: medicine._id,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          movementType: "purchase_in",
          quantityDelta: input.quantityReceived,
          balanceAfter: input.quantityReceived,
          referenceType: "manual",
          referenceId: String(batch._id),
          reason: "Initial batch stock received",
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorEmail: actor.email
        }
      ],
      { session }
    );

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "BATCH_CREATED",
          entityType: "medicine_batch",
          entityId: String(batch._id),
          clientId: null,
          metadata: {
            medicineSku: medicine.sku,
            batchNumber: batch.batchNumber,
            quantityReceived: batch.quantityReceived
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return {
      id: String(batch._id),
      medicineId: String(batch.medicineId),
      batchNumber: batch.batchNumber,
      quantityAvailable: batch.quantityAvailable,
      expiryDate: batch.expiryDate.toISOString()
    };
  });
}

export async function adjustBatchStock(
  batchId: string,
  input: AdjustBatchStockInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
) {
  if (!mongoose.isValidObjectId(batchId)) {
    throw new AppError(400, "INVALID_BATCH_ID", "Invalid batch ID");
  }

  const isInbound = input.adjustmentType === "adjustment_in" || input.adjustmentType === "return_in";
  const delta = isInbound ? input.quantity : -input.quantity;

  return runInTransaction(async (session) => {
    const batch = await MedicineBatchModel.findById(batchId).session(session);
    if (!batch) {
      throw new AppError(404, "BATCH_NOT_FOUND", "Batch not found");
    }

    const nextAvailable = batch.quantityAvailable + delta;
    if (nextAvailable < 0) {
      throw new AppError(
        400,
        "INSUFFICIENT_STOCK",
        `Cannot reduce batch stock below zero (available: ${batch.quantityAvailable})`
      );
    }
    if (nextAvailable < batch.quantityReserved) {
      throw new AppError(
        400,
        "RESERVED_STOCK_CONFLICT",
        `Cannot reduce available stock below reserved quantity (${batch.quantityReserved})`
      );
    }

    batch.quantityAvailable = nextAvailable;
    await batch.save({ session });

    await InventoryMovementModel.create(
      [
        {
          medicineId: batch.medicineId,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          movementType: input.adjustmentType,
          quantityDelta: delta,
          balanceAfter: nextAvailable,
          referenceType: "manual",
          referenceId: String(batch._id),
          reason: input.reason,
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorEmail: actor.email
        }
      ],
      { session }
    );

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "BATCH_STOCK_ADJUSTED",
          entityType: "medicine_batch",
          entityId: String(batch._id),
          clientId: null,
          metadata: {
            batchNumber: batch.batchNumber,
            adjustmentType: input.adjustmentType,
            delta,
            balanceAfter: nextAvailable,
            reason: input.reason
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return {
      id: String(batch._id),
      batchNumber: batch.batchNumber,
      quantityAvailable: batch.quantityAvailable
    };
  });
}
