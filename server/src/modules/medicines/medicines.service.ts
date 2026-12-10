import mongoose from "mongoose";
import {
  getBatchStatus,
  getMedicineStockStatus,
  type MedicineInput,
  type MedicineInventorySummary,
  type MedicineQuery,
  type MedicineUpdateInput
} from "@medez/shared";
import { CompanySettingsModel } from "../../models/CompanySettings.js";
import { MedicineModel } from "../../models/Medicine.js";
import { MedicineBatchModel } from "../../models/MedicineBatch.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { recordAuditLog } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";

export async function getInventoryThresholds(): Promise<{
  defaultLowStockThreshold: number;
  nearExpiryDays: number;
}> {
  const settings = await CompanySettingsModel.findOne({ singletonKey: "primary" })
    .select("defaultLowStockThreshold nearExpiryDays")
    .lean();
  return {
    defaultLowStockThreshold: settings?.defaultLowStockThreshold ?? 20,
    nearExpiryDays: settings?.nearExpiryDays ?? 90
  };
}

export async function listMedicinesWithInventory(query: MedicineQuery): Promise<{
  items: MedicineInventorySummary[];
  total: number;
  page: number;
  limit: number;
}> {
  const filter: Record<string, unknown> = {};
  if (!query.includeInactive) {
    filter.isActive = true;
  }
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { sku: regex },
      { name: regex },
      { genericName: regex },
      { manufacturer: regex },
      { hsnCode: regex }
    ];
  }

  const [{ defaultLowStockThreshold, nearExpiryDays }, medicines] = await Promise.all([
    getInventoryThresholds(),
    MedicineModel.find(filter).sort({ name: 1 }).lean()
  ]);

  if (medicines.length === 0) {
    return { items: [], total: 0, page: query.page, limit: query.limit };
  }

  const medicineIds = medicines.map((m) => m._id);
  const batches = await MedicineBatchModel.find({
    medicineId: { $in: medicineIds },
    isActive: true
  })
    .select("medicineId expiryDate quantityAvailable quantityReserved isActive")
    .lean();

  const now = new Date();
  const batchesByMedicine = new Map<string, typeof batches>();
  for (const batch of batches) {
    const key = String(batch.medicineId);
    const list = batchesByMedicine.get(key) ?? [];
    list.push(batch);
    batchesByMedicine.set(key, list);
  }

  let summaries: MedicineInventorySummary[] = medicines.map((med) => {
    const medBatches = batchesByMedicine.get(String(med._id)) ?? [];
    let totalAvailable = 0;
    let totalReserved = 0;
    let totalSellable = 0;
    let activeBatchCount = 0;
    let nearExpiryBatchCount = 0;
    let expiredBatchCount = 0;
    let earliestValidExpiry: Date | null = null;

    for (const batch of medBatches) {
      if (batch.quantityAvailable <= 0) continue;
      const status = getBatchStatus(batch.expiryDate, batch.quantityAvailable, nearExpiryDays, now);
      if (status === "expired") {
        expiredBatchCount += 1;
        continue;
      }
      if (status === "near_expiry") {
        nearExpiryBatchCount += 1;
      }
      activeBatchCount += 1;
      totalAvailable += batch.quantityAvailable;
      totalReserved += batch.quantityReserved;
      totalSellable += Math.max(0, batch.quantityAvailable - batch.quantityReserved);

      if (!earliestValidExpiry || batch.expiryDate.getTime() < earliestValidExpiry.getTime()) {
        earliestValidExpiry = batch.expiryDate;
      }
    }

    const effectiveThreshold = med.lowStockThreshold ?? defaultLowStockThreshold;
    const stockStatus = getMedicineStockStatus(totalSellable, effectiveThreshold);

    return {
      id: String(med._id),
      sku: med.sku,
      name: med.name,
      genericName: med.genericName,
      manufacturer: med.manufacturer,
      dosageForm: med.dosageForm,
      packSize: med.packSize,
      unit: med.unit,
      hsnCode: med.hsnCode,
      gstRate: med.gstRate,
      scheduleType: med.scheduleType,
      lowStockThreshold: med.lowStockThreshold,
      effectiveThreshold,
      mrp: med.mrp,
      defaultSalePrice: med.defaultSalePrice,
      requiresColdChain: med.requiresColdChain,
      isActive: med.isActive,
      totalAvailable,
      totalReserved,
      totalSellable,
      activeBatchCount,
      nearExpiryBatchCount,
      expiredBatchCount,
      earliestValidExpiry: earliestValidExpiry ? earliestValidExpiry.toISOString() : null,
      stockStatus,
      createdAt: med.createdAt.toISOString(),
      updatedAt: med.updatedAt.toISOString()
    };
  });

  if (query.stockStatus) {
    summaries = summaries.filter((item) => item.stockStatus === query.stockStatus);
  }

  const total = summaries.length;
  const start = (query.page - 1) * query.limit;
  const items = summaries.slice(start, start + query.limit);

  return { items, total, page: query.page, limit: query.limit };
}

export async function getInventoryOverviewStats() {
  const { items } = await listMedicinesWithInventory({
    includeInactive: false,
    page: 1,
    limit: 5000
  });

  return {
    totalActiveMedicines: items.length,
    inStockCount: items.filter((i) => i.stockStatus === "in_stock").length,
    lowStockCount: items.filter((i) => i.stockStatus === "low_stock").length,
    outOfStockCount: items.filter((i) => i.stockStatus === "out_of_stock").length,
    nearExpiryBatchCount: items.reduce((acc, i) => acc + i.nearExpiryBatchCount, 0),
    expiredBatchCount: items.reduce((acc, i) => acc + i.expiredBatchCount, 0)
  };
}

export async function createMedicine(
  input: MedicineInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
) {
  const existing = await MedicineModel.findOne({ sku: input.sku.toUpperCase() }).select("_id").lean();
  if (existing) {
    throw new AppError(409, "SKU_EXISTS", `A medicine with SKU ${input.sku} already exists`);
  }

  const created = await MedicineModel.create({
    ...input,
    sku: input.sku.toUpperCase(),
    lowStockThreshold: input.lowStockThreshold ?? null
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "MEDICINE_CREATED",
    entityType: "medicine",
    entityId: String(created._id),
    metadata: { sku: created.sku, name: created.name, gstRate: created.gstRate },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return {
    id: String(created._id),
    sku: created.sku,
    name: created.name,
    genericName: created.genericName,
    manufacturer: created.manufacturer,
    dosageForm: created.dosageForm,
    packSize: created.packSize,
    unit: created.unit,
    hsnCode: created.hsnCode,
    gstRate: created.gstRate,
    scheduleType: created.scheduleType,
    lowStockThreshold: created.lowStockThreshold,
    mrp: created.mrp,
    defaultSalePrice: created.defaultSalePrice,
    requiresColdChain: created.requiresColdChain,
    isActive: created.isActive
  };
}

export async function updateMedicine(
  medicineId: string,
  input: MedicineUpdateInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
) {
  if (!mongoose.isValidObjectId(medicineId)) {
    throw new AppError(400, "INVALID_MEDICINE_ID", "Invalid medicine ID");
  }

  if (input.sku) {
    const duplicate = await MedicineModel.findOne({
      sku: input.sku.toUpperCase(),
      _id: { $ne: new mongoose.Types.ObjectId(medicineId) }
    })
      .select("_id")
      .lean();
    if (duplicate) {
      throw new AppError(409, "SKU_EXISTS", `SKU ${input.sku} is already in use`);
    }
  }

  const updated = await MedicineModel.findByIdAndUpdate(
    medicineId,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError(404, "MEDICINE_NOT_FOUND", "Medicine not found");
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "MEDICINE_UPDATED",
    entityType: "medicine",
    entityId: String(updated._id),
    metadata: { sku: updated.sku, name: updated.name },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return updated;
}
