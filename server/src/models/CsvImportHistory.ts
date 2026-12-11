import mongoose, { type Document, type Model, Schema } from "mongoose";
import {
  CSV_DUPLICATE_STRATEGIES,
  CSV_IMPORT_STATUSES,
  type CsvDuplicateStrategy,
  type CsvImportStatus,
  type CsvValidationErrorItem
} from "@medez/shared";

export interface ICsvImportHistory {
  originalFileName: string;
  storedFilePath: string;
  fileSizeBytes: number;
  fileSha256: string;
  status: CsvImportStatus;
  detectedHeaders: string[];
  columnMapping: Record<string, string>;
  duplicateStrategy: CsvDuplicateStrategy;
  totalRows: number;
  validRowsCount: number;
  errorRowsCount: number;
  duplicateRowsCount: number;
  insertedMedicinesCount: number;
  insertedBatchesCount: number;
  skippedRowsCount: number;
  validationErrors: CsvValidationErrorItem[];
  actorUserId: mongoose.Types.ObjectId | null;
  actorEmail?: string;
  committedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CsvImportHistoryDocument = ICsvImportHistory & Document;

const validationErrorSubSchema = new Schema<CsvValidationErrorItem>(
  {
    rowNumber: { type: Number, required: true },
    sku: { type: String, default: "" },
    batchNumber: { type: String, default: "" },
    field: { type: String, default: "" },
    message: { type: String, required: true }
  },
  { _id: false }
);

const csvImportHistorySchema = new Schema<ICsvImportHistory>(
  {
    originalFileName: { type: String, required: true, trim: true },
    storedFilePath: { type: String, required: true },
    fileSizeBytes: { type: Number, required: true, min: 0 },
    fileSha256: { type: String, required: true },
    status: { type: String, enum: CSV_IMPORT_STATUSES, default: "uploaded" },
    detectedHeaders: { type: [String], default: [] },
    columnMapping: { type: Schema.Types.Mixed, default: {} },
    duplicateStrategy: { type: String, enum: CSV_DUPLICATE_STRATEGIES, default: "skip" },
    totalRows: { type: Number, default: 0 },
    validRowsCount: { type: Number, default: 0 },
    errorRowsCount: { type: Number, default: 0 },
    duplicateRowsCount: { type: Number, default: 0 },
    insertedMedicinesCount: { type: Number, default: 0 },
    insertedBatchesCount: { type: Number, default: 0 },
    skippedRowsCount: { type: Number, default: 0 },
    validationErrors: { type: [validationErrorSubSchema], default: [] },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    actorEmail: { type: String, trim: true, lowercase: true },
    committedAt: { type: Date, default: null }
  },
  {
    collection: "csv_import_history",
    timestamps: true
  }
);

csvImportHistorySchema.index({ createdAt: -1 });
csvImportHistorySchema.index({ status: 1, createdAt: -1 });

export const CsvImportHistoryModel: Model<ICsvImportHistory> =
  mongoose.models.CsvImportHistory ??
  mongoose.model<ICsvImportHistory>("CsvImportHistory", csvImportHistorySchema);
