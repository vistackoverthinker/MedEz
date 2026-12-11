import { z } from "zod";
import { DOSAGE_FORMS, GST_RATES, MEDICINE_UNITS, SCHEDULE_TYPES } from "../constants/domain.js";
import { HSN_CODE_REGEX } from "./medicine.js";

export const CSV_DUPLICATE_STRATEGIES = ["skip", "reject"] as const;
export type CsvDuplicateStrategy = (typeof CSV_DUPLICATE_STRATEGIES)[number];

export const CSV_IMPORT_STATUSES = [
  "uploaded",
  "validated",
  "committed",
  "failed",
  "cancelled"
] as const;
export type CsvImportStatus = (typeof CSV_IMPORT_STATUSES)[number];

export interface CsvImportFieldSpec {
  key: CsvCanonicalField;
  label: string;
  required: boolean;
  aliases: string[];
}

export const CSV_CANONICAL_FIELDS = [
  "sku",
  "medicineName",
  "genericName",
  "manufacturer",
  "dosageForm",
  "packSize",
  "unit",
  "hsnCode",
  "gstRate",
  "scheduleType",
  "batchNumber",
  "manufactureDate",
  "expiryDate",
  "quantityReceived",
  "purchasePrice",
  "mrp",
  "salePrice",
  "rackLocation",
  "lowStockThreshold",
  "requiresColdChain"
] as const;

export type CsvCanonicalField = (typeof CSV_CANONICAL_FIELDS)[number];

export const CSV_FIELD_SPECS: CsvImportFieldSpec[] = [
  { key: "sku", label: "Medicine SKU", required: true, aliases: ["sku", "item_code", "medicine_code", "code"] },
  { key: "medicineName", label: "Medicine Name", required: true, aliases: ["medicine_name", "name", "brand_name", "product_name"] },
  { key: "genericName", label: "Generic / Salt", required: true, aliases: ["generic_name", "generic", "salt", "composition"] },
  { key: "manufacturer", label: "Manufacturer", required: true, aliases: ["manufacturer", "mfg", "company", "brand"] },
  { key: "dosageForm", label: "Dosage Form", required: true, aliases: ["dosage_form", "form", "type"] },
  { key: "packSize", label: "Pack Size", required: true, aliases: ["pack_size", "pack", "packing"] },
  { key: "unit", label: "Unit", required: true, aliases: ["unit", "uom"] },
  { key: "hsnCode", label: "HSN Code", required: true, aliases: ["hsn", "hsn_code"] },
  { key: "gstRate", label: "GST Rate (%)", required: true, aliases: ["gst", "gst_rate", "tax_rate"] },
  { key: "batchNumber", label: "Batch Number", required: true, aliases: ["batch", "batch_no", "batch_number", "lot_no"] },
  { key: "expiryDate", label: "Expiry Date", required: true, aliases: ["expiry", "expiry_date", "exp_date"] },
  { key: "quantityReceived", label: "Quantity", required: true, aliases: ["quantity", "qty", "quantity_received", "stock"] },
  { key: "purchasePrice", label: "Purchase Price", required: true, aliases: ["purchase_price", "buy_price", "cost_price", "ptr"] },
  { key: "mrp", label: "MRP", required: true, aliases: ["mrp"] },
  { key: "salePrice", label: "Wholesale Sale Price", required: true, aliases: ["sale_price", "wholesale_price", "pts", "rate"] },
  { key: "scheduleType", label: "Schedule", required: false, aliases: ["schedule", "schedule_type"] },
  { key: "manufactureDate", label: "Manufacture Date", required: false, aliases: ["manufacture_date", "mfg_date"] },
  { key: "rackLocation", label: "Rack Location", required: false, aliases: ["rack", "rack_location", "bin"] },
  { key: "lowStockThreshold", label: "Low Stock Threshold", required: false, aliases: ["low_stock_threshold", "min_stock", "reorder_level"] },
  { key: "requiresColdChain", label: "Cold Chain", required: false, aliases: ["cold_chain", "requires_cold_chain"] }
];

export function parseImportDate(raw: string | undefined): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const dt = new Date(`${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}T00:00:00.000Z`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const dt = new Date(`${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}T00:00:00.000Z`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseBooleanFlag(val: unknown): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val === 1;
  if (typeof val === "string") {
    const s = val.trim().toLowerCase();
    return s === "true" || s === "yes" || s === "1" || s === "y";
  }
  return false;
}

export const csvImportRowSchema = z
  .object({
    sku: z.string().trim().toUpperCase().min(2, "SKU is required").max(40),
    medicineName: z.string().trim().min(2, "Medicine name is required").max(180),
    genericName: z.string().trim().min(2, "Generic name is required").max(220),
    manufacturer: z.string().trim().min(2, "Manufacturer is required").max(150),
    dosageForm: z.enum(DOSAGE_FORMS),
    packSize: z.string().trim().min(1, "Pack size is required").max(80),
    unit: z.string().trim().toLowerCase().pipe(z.enum(MEDICINE_UNITS)),
    hsnCode: z.string().trim().regex(HSN_CODE_REGEX, "HSN code must be 4 to 8 digits"),
    gstRate: z.coerce
      .number()
      .refine((v): v is (typeof GST_RATES)[number] => (GST_RATES as readonly number[]).includes(v), {
        message: "GST rate must be 0, 5, 12, 18, or 28"
      }),
    scheduleType: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : "H"))
      .pipe(z.enum(SCHEDULE_TYPES)),
    batchNumber: z.string().trim().toUpperCase().min(2, "Batch number is required").max(60),
    manufactureDate: z.string().trim().optional().default(""),
    expiryDate: z.string().trim().min(1, "Expiry date is required"),
    quantityReceived: z.coerce.number().int().min(1, "Quantity must be an integer >= 1"),
    purchasePrice: z.coerce.number().min(0, "Purchase price cannot be negative"),
    mrp: z.coerce.number().min(0, "MRP cannot be negative"),
    salePrice: z.coerce.number().min(0, "Sale price cannot be negative"),
    rackLocation: z.string().trim().max(40).optional().default(""),
    lowStockThreshold: z
      .union([z.coerce.number().int().min(0).max(100000), z.literal(""), z.null(), z.undefined()])
      .transform((v) => (v === "" || v === undefined ? null : v)),
    requiresColdChain: z.unknown().optional().transform(parseBooleanFlag)
  })
  .superRefine((val, ctx) => {
    const exp = parseImportDate(val.expiryDate);
    if (!exp) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid expiry date (use YYYY-MM-DD or DD/MM/YYYY)",
        path: ["expiryDate"]
      });
    }
    if (val.manufactureDate) {
      const mfg = parseImportDate(val.manufactureDate);
      if (!mfg) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid manufacture date",
          path: ["manufactureDate"]
        });
      } else if (exp && mfg.getTime() >= exp.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Expiry date must be after manufacture date",
          path: ["expiryDate"]
        });
      }
    }
  });

export type CsvImportNormalizedRow = z.infer<typeof csvImportRowSchema>;

export const validateCsvImportRequestSchema = z.object({
  columnMapping: z.record(z.string(), z.string()),
  duplicateStrategy: z.enum(CSV_DUPLICATE_STRATEGIES).default("skip")
});

export type ValidateCsvImportRequest = z.infer<typeof validateCsvImportRequestSchema>;

export interface CsvValidationErrorItem {
  rowNumber: number;
  sku: string;
  batchNumber: string;
  field: string;
  message: string;
}

export interface CsvValidationRowPreview {
  rowNumber: number;
  sku: string;
  medicineName: string;
  batchNumber: string;
  expiryDate: string;
  quantityReceived: number;
  salePrice: number;
  rowStatus: "valid" | "duplicate_batch" | "error";
  reusesExistingMedicine: boolean;
  message?: string;
}

export interface CsvImportHistoryItem {
  id: string;
  originalFileName: string;
  fileSizeBytes: number;
  status: CsvImportStatus;
  duplicateStrategy: CsvDuplicateStrategy;
  totalRows: number;
  validRowsCount: number;
  errorRowsCount: number;
  duplicateRowsCount: number;
  insertedMedicinesCount: number;
  insertedBatchesCount: number;
  skippedRowsCount: number;
  actorEmail?: string;
  committedAt: string | null;
  createdAt: string;
}
