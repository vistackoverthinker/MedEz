import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import {
  parseImportDate,
  suggestColumnMapping,
  type CsvImportHistoryItem,
  type ValidateCsvImportRequest
} from "@medez/shared";
import { AuditLogModel } from "../../models/AuditLog.js";
import { CsvImportHistoryModel, type ICsvImportHistory } from "../../models/CsvImportHistory.js";
import { InventoryMovementModel } from "../../models/InventoryMovement.js";
import { MedicineModel } from "../../models/Medicine.js";
import { MedicineBatchModel } from "../../models/MedicineBatch.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { runInTransaction } from "../../utils/transaction.js";
import { recordAuditLog } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";
import {
  buildBatchCompositeKey,
  buildErrorReportCsv,
  parseCsvContent,
  validateColumnMappingCompleteness,
  validateMappedCsvRows
} from "./csvParser.js";

function computeSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

async function loadExistingInventoryKeys(): Promise<{
  existingSkus: Map<string, mongoose.Types.ObjectId>;
  existingBatchKeys: Set<string>;
}> {
  const medicines = await MedicineModel.find().select("_id sku").lean();
  const existingSkus = new Map<string, mongoose.Types.ObjectId>();
  const idToSku = new Map<string, string>();

  for (const med of medicines) {
    const sku = med.sku.toUpperCase();
    existingSkus.set(sku, med._id);
    idToSku.set(String(med._id), sku);
  }

  const batches = await MedicineBatchModel.find().select("medicineId batchNumber").lean();
  const existingBatchKeys = new Set<string>();
  for (const batch of batches) {
    const sku = idToSku.get(String(batch.medicineId));
    if (sku) {
      existingBatchKeys.add(buildBatchCompositeKey(sku, batch.batchNumber));
    }
  }

  return { existingSkus, existingBatchKeys };
}

function toHistoryItem(doc: { _id: unknown } & ICsvImportHistory): CsvImportHistoryItem {
  return {
    id: String(doc._id),
    originalFileName: doc.originalFileName,
    fileSizeBytes: doc.fileSizeBytes,
    status: doc.status,
    duplicateStrategy: doc.duplicateStrategy,
    totalRows: doc.totalRows,
    validRowsCount: doc.validRowsCount,
    errorRowsCount: doc.errorRowsCount,
    duplicateRowsCount: doc.duplicateRowsCount,
    insertedMedicinesCount: doc.insertedMedicinesCount,
    insertedBatchesCount: doc.insertedBatchesCount,
    skippedRowsCount: doc.skippedRowsCount,
    actorEmail: doc.actorEmail,
    committedAt: doc.committedAt ? doc.committedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString()
  };
}

export async function stageUploadedCsv(params: {
  originalFileName: string;
  buffer: Buffer;
  uploadDir: string;
  actor: AuthenticatedUser;
  meta: RequestMeta;
}) {
  const csvText = params.buffer.toString("utf8");
  const parsed = parseCsvContent(csvText);

  if (parsed.headers.length === 0 || parsed.rows.length === 0) {
    throw new AppError(400, "EMPTY_CSV", "Uploaded CSV contains no headers or data rows");
  }

  const targetDir = path.resolve(params.uploadDir, "csv");
  await fs.mkdir(targetDir, { recursive: true });
  const storedFilePath = path.join(targetDir, `${crypto.randomUUID()}.csv`);
  await fs.writeFile(storedFilePath, params.buffer);

  const fileSha256 = computeSha256(params.buffer);
  const suggestedMapping = suggestColumnMapping(parsed.headers);

  const record = await CsvImportHistoryModel.create({
    originalFileName: path.basename(params.originalFileName),
    storedFilePath,
    fileSizeBytes: params.buffer.length,
    fileSha256,
    status: "uploaded",
    detectedHeaders: parsed.headers,
    columnMapping: suggestedMapping,
    duplicateStrategy: "skip",
    totalRows: parsed.rows.length,
    actorUserId: new mongoose.Types.ObjectId(params.actor.id),
    actorEmail: params.actor.email
  });

  await recordAuditLog({
    actorUserId: params.actor.id,
    actorRole: params.actor.role,
    actorEmail: params.actor.email,
    action: "CSV_IMPORT_UPLOADED",
    entityType: "csv_import",
    entityId: String(record._id),
    metadata: { originalFileName: record.originalFileName, totalRows: record.totalRows },
    ipAddress: params.meta.ipAddress,
    userAgent: params.meta.userAgent
  });

  return {
    importId: String(record._id),
    originalFileName: record.originalFileName,
    totalRows: parsed.rows.length,
    headers: parsed.headers,
    suggestedMapping,
    sampleRows: parsed.rows.slice(0, 10)
  };
}

export async function validateStagedCsv(
  importId: string,
  input: ValidateCsvImportRequest
) {
  if (!mongoose.isValidObjectId(importId)) {
    throw new AppError(400, "INVALID_IMPORT_ID", "Invalid import ID");
  }

  const record = await CsvImportHistoryModel.findById(importId);
  if (!record) {
    throw new AppError(404, "IMPORT_NOT_FOUND", "CSV import record not found");
  }
  if (record.status === "committed") {
    throw new AppError(409, "IMPORT_ALREADY_COMMITTED", "This CSV import has already been committed");
  }

  const missingFields = validateColumnMappingCompleteness(
    input.columnMapping,
    record.detectedHeaders
  );
  if (missingFields.length > 0) {
    throw new AppError(
      400,
      "INCOMPLETE_COLUMN_MAPPING",
      `Missing required column mappings: ${missingFields.join(", ")}`
    );
  }

  const fileBuffer = await fs.readFile(record.storedFilePath);
  if (computeSha256(fileBuffer) !== record.fileSha256) {
    throw new AppError(409, "FILE_INTEGRITY_MISMATCH", "Staged CSV file checksum mismatch");
  }

  const parsed = parseCsvContent(fileBuffer.toString("utf8"));
  const { existingSkus, existingBatchKeys } = await loadExistingInventoryKeys();

  const summary = validateMappedCsvRows({
    rows: parsed.rows,
    columnMapping: input.columnMapping,
    duplicateStrategy: input.duplicateStrategy,
    existingSkus: new Set(existingSkus.keys()),
    existingBatchKeys
  });

  const combinedErrors =
    input.duplicateStrategy === "reject"
      ? summary.validationErrors
      : [...summary.validationErrors, ...summary.duplicateErrors];

  record.columnMapping = input.columnMapping;
  record.duplicateStrategy = input.duplicateStrategy;
  record.status = "validated";
  record.totalRows = summary.totalRows;
  record.validRowsCount = summary.validRows.length;
  record.errorRowsCount = summary.validationErrors.length;
  record.duplicateRowsCount = summary.duplicateErrors.length;
  record.validationErrors = combinedErrors.slice(0, 5000);
  await record.save();

  const canConfirm =
    summary.validationErrors.length === 0 &&
    summary.validRows.length > 0 &&
    (input.duplicateStrategy === "skip" || summary.duplicateErrors.length === 0);

  return {
    importId: String(record._id),
    status: record.status,
    duplicateStrategy: record.duplicateStrategy,
    totalRows: summary.totalRows,
    validRowsCount: summary.validRows.length,
    errorRowsCount: summary.validationErrors.length,
    duplicateRowsCount: summary.duplicateErrors.length,
    canConfirm,
    previews: summary.previews.slice(0, 100),
    errors: combinedErrors.slice(0, 200)
  };
}

export async function generateImportErrorReportCsv(importId: string): Promise<{
  fileName: string;
  csv: string;
}> {
  if (!mongoose.isValidObjectId(importId)) {
    throw new AppError(400, "INVALID_IMPORT_ID", "Invalid import ID");
  }

  const record = await CsvImportHistoryModel.findById(importId).lean();
  if (!record) {
    throw new AppError(404, "IMPORT_NOT_FOUND", "CSV import record not found");
  }

  const csv = buildErrorReportCsv(record.validationErrors ?? []);
  const baseName = record.originalFileName.replace(/\.csv$/i, "");
  return {
    fileName: `${baseName}-errors.csv`,
    csv
  };
}

export async function confirmStagedCsvImport(
  importId: string,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<CsvImportHistoryItem> {
  if (!mongoose.isValidObjectId(importId)) {
    throw new AppError(400, "INVALID_IMPORT_ID", "Invalid import ID");
  }

  const record = await CsvImportHistoryModel.findById(importId);
  if (!record) {
    throw new AppError(404, "IMPORT_NOT_FOUND", "CSV import record not found");
  }
  if (record.status === "committed") {
    throw new AppError(409, "IMPORT_ALREADY_COMMITTED", "This CSV import has already been committed");
  }
  if (record.status !== "validated") {
    throw new AppError(400, "IMPORT_NOT_VALIDATED", "CSV import must be validated before confirmation");
  }
  if (record.errorRowsCount > 0) {
    throw new AppError(400, "IMPORT_HAS_ERRORS", "Resolve CSV validation errors before committing");
  }
  if (record.duplicateStrategy === "reject" && record.duplicateRowsCount > 0) {
    throw new AppError(400, "DUPLICATE_BATCHES_REJECTED", "Duplicate batches exist under reject policy");
  }
  if (record.validRowsCount === 0) {
    throw new AppError(400, "NO_VALID_ROWS", "No valid rows available to import");
  }

  const fileBuffer = await fs.readFile(record.storedFilePath);
  if (computeSha256(fileBuffer) !== record.fileSha256) {
    throw new AppError(409, "FILE_INTEGRITY_MISMATCH", "Staged CSV file checksum mismatch");
  }

  const parsed = parseCsvContent(fileBuffer.toString("utf8"));

  return runInTransaction(async (session) => {
    const medicines = await MedicineModel.find().select("_id sku").session(session).lean();
    const skuToMedId = new Map<string, mongoose.Types.ObjectId>();
    const idToSku = new Map<string, string>();
    for (const m of medicines) {
      skuToMedId.set(m.sku.toUpperCase(), m._id);
      idToSku.set(String(m._id), m.sku.toUpperCase());
    }

    const batches = await MedicineBatchModel.find().select("medicineId batchNumber").session(session).lean();
    const existingBatchKeys = new Set<string>();
    for (const b of batches) {
      const sku = idToSku.get(String(b.medicineId));
      if (sku) {
        existingBatchKeys.add(buildBatchCompositeKey(sku, b.batchNumber));
      }
    }

    const summary = validateMappedCsvRows({
      rows: parsed.rows,
      columnMapping: record.columnMapping,
      duplicateStrategy: record.duplicateStrategy,
      existingSkus: new Set(skuToMedId.keys()),
      existingBatchKeys
    });

    if (
      summary.validationErrors.length > 0 ||
      (record.duplicateStrategy === "reject" && summary.duplicateErrors.length > 0)
    ) {
      throw new AppError(
        409,
        "STALE_VALIDATION",
        "Inventory changed since validation; please re-validate before committing"
      );
    }

    let insertedMedicinesCount = 0;
    let insertedBatchesCount = 0;

    for (const staged of summary.validRows) {
      const row = staged.data;
      let medicineId = skuToMedId.get(row.sku);

      // Never overwrite an existing medicine master's pricing/HSN/GST
      if (!medicineId) {
        const [createdMed] = await MedicineModel.create(
          [
            {
              sku: row.sku,
              name: row.medicineName,
              genericName: row.genericName,
              manufacturer: row.manufacturer,
              dosageForm: row.dosageForm,
              packSize: row.packSize,
              unit: row.unit,
              hsnCode: row.hsnCode,
              gstRate: row.gstRate,
              scheduleType: row.scheduleType,
              lowStockThreshold: row.lowStockThreshold,
              mrp: row.mrp,
              defaultSalePrice: row.salePrice,
              requiresColdChain: row.requiresColdChain,
              isActive: true
            }
          ],
          { session }
        );
        if (!createdMed) {
          throw new Error(`Failed to create medicine for SKU ${row.sku}`);
        }
        medicineId = createdMed._id;
        skuToMedId.set(row.sku, medicineId);
        insertedMedicinesCount += 1;
      }

      const expiryDate = parseImportDate(row.expiryDate);
      const manufactureDate = parseImportDate(row.manufactureDate);
      if (!expiryDate) {
        throw new AppError(400, "INVALID_DATE", `Invalid expiry date on row ${staged.rowNumber}`);
      }

      const [createdBatch] = await MedicineBatchModel.create(
        [
          {
            medicineId,
            supplierId: null,
            batchNumber: row.batchNumber,
            manufactureDate,
            expiryDate,
            quantityReceived: row.quantityReceived,
            quantityAvailable: row.quantityReceived,
            quantityReserved: 0,
            purchasePrice: row.purchasePrice,
            mrp: row.mrp,
            salePrice: row.salePrice,
            rackLocation: row.rackLocation || undefined,
            notes: `Imported via CSV (${record.originalFileName})`,
            isActive: true
          }
        ],
        { session }
      );
      if (!createdBatch) {
        throw new Error(`Failed to create batch ${row.batchNumber}`);
      }

      await InventoryMovementModel.create(
        [
          {
            medicineId,
            batchId: createdBatch._id,
            batchNumber: createdBatch.batchNumber,
            movementType: "csv_import",
            quantityDelta: row.quantityReceived,
            balanceAfter: row.quantityReceived,
            referenceType: "csv_import",
            referenceId: String(record._id),
            reason: `CSV import: ${record.originalFileName}`,
            actorUserId: new mongoose.Types.ObjectId(actor.id),
            actorEmail: actor.email
          }
        ],
        { session }
      );

      insertedBatchesCount += 1;
    }

    const updatedRecord = await CsvImportHistoryModel.findByIdAndUpdate(
      record._id,
      {
        $set: {
          status: "committed",
          insertedMedicinesCount,
          insertedBatchesCount,
          skippedRowsCount: summary.duplicateErrors.length,
          committedAt: new Date()
        }
      },
      { new: true, session }
    ).lean();

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "CSV_IMPORT_COMMITTED",
          entityType: "csv_import",
          entityId: String(record._id),
          clientId: null,
          metadata: {
            originalFileName: record.originalFileName,
            insertedMedicinesCount,
            insertedBatchesCount,
            skippedRowsCount: summary.duplicateErrors.length
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    if (!updatedRecord) {
      throw new Error("Failed to finalize import history record");
    }

    return toHistoryItem(updatedRecord);
  });
}

export async function listCsvImportHistory(page = 1, limit = 20): Promise<{
  items: CsvImportHistoryItem[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    CsvImportHistoryModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    CsvImportHistoryModel.countDocuments()
  ]);

  return {
    items: docs.map(toHistoryItem),
    total,
    page,
    limit
  };
}
