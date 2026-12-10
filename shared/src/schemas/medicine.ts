import { z } from "zod";
import {
  DOSAGE_FORMS,
  GST_RATES,
  MEDICINE_UNITS,
  SCHEDULE_TYPES,
  STOCK_STATUSES
} from "../constants/domain.js";

export const HSN_CODE_REGEX = /^[0-9]{4,8}$/;

export const medicineInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "SKU is required")
    .max(40),
  name: z.string().trim().min(2, "Medicine name is required").max(180),
  genericName: z.string().trim().min(2, "Generic / salt name is required").max(220),
  manufacturer: z.string().trim().min(2, "Manufacturer is required").max(150),
  dosageForm: z.enum(DOSAGE_FORMS),
  packSize: z.string().trim().min(1, "Pack size is required").max(80),
  unit: z.enum(MEDICINE_UNITS),
  hsnCode: z.string().trim().regex(HSN_CODE_REGEX, "HSN code must be 4 to 8 digits"),
  gstRate: z.coerce
    .number()
    .refine((val): val is (typeof GST_RATES)[number] => (GST_RATES as readonly number[]).includes(val), {
      message: "GST rate must be 0, 5, 12, 18, or 28"
    }),
  scheduleType: z.enum(SCHEDULE_TYPES).default("H"),
  lowStockThreshold: z.coerce.number().int().min(0).max(100000).optional().nullable(),
  mrp: z.coerce.number().min(0, "MRP cannot be negative"),
  defaultSalePrice: z.coerce.number().min(0, "Sale price cannot be negative"),
  requiresColdChain: z.boolean().default(false),
  isActive: z.boolean().default(true)
});

export type MedicineInput = z.infer<typeof medicineInputSchema>;

export const medicineUpdateSchema = medicineInputSchema.partial();
export type MedicineUpdateInput = z.infer<typeof medicineUpdateSchema>;

export const medicineQuerySchema = z.object({
  search: z.string().trim().optional(),
  stockStatus: z.enum(STOCK_STATUSES).optional(),
  includeInactive: z.coerce.boolean().default(false),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});

export type MedicineQuery = z.infer<typeof medicineQuerySchema>;

export interface MedicineInventorySummary {
  id: string;
  sku: string;
  name: string;
  genericName: string;
  manufacturer: string;
  dosageForm: (typeof DOSAGE_FORMS)[number];
  packSize: string;
  unit: (typeof MEDICINE_UNITS)[number];
  hsnCode: string;
  gstRate: (typeof GST_RATES)[number];
  scheduleType: (typeof SCHEDULE_TYPES)[number];
  lowStockThreshold: number | null;
  effectiveThreshold: number;
  mrp: number;
  defaultSalePrice: number;
  requiresColdChain: boolean;
  isActive: boolean;
  totalAvailable: number;
  totalReserved: number;
  totalSellable: number;
  activeBatchCount: number;
  nearExpiryBatchCount: number;
  expiredBatchCount: number;
  earliestValidExpiry: string | null;
  stockStatus: (typeof STOCK_STATUSES)[number];
  createdAt: string;
  updatedAt: string;
}
