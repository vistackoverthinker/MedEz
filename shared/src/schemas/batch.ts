import { z } from "zod";
import { BATCH_STATUSES, MANUAL_ADJUSTMENT_TYPES } from "../constants/domain.js";

export const createBatchSchema = z
  .object({
    medicineId: z.string().trim().min(1, "Medicine is required"),
    supplierId: z.string().trim().optional().nullable(),
    batchNumber: z.string().trim().toUpperCase().min(2, "Batch number is required").max(60),
    manufactureDate: z.string().trim().optional().nullable(),
    expiryDate: z.string().trim().min(1, "Expiry date is required"),
    quantityReceived: z.coerce.number().int().min(1, "Quantity must be at least 1"),
    purchasePrice: z.coerce.number().min(0, "Purchase price cannot be negative"),
    mrp: z.coerce.number().min(0, "MRP cannot be negative"),
    salePrice: z.coerce.number().min(0, "Sale price cannot be negative"),
    rackLocation: z.string().trim().max(40).optional().or(z.literal("")),
    notes: z.string().trim().max(400).optional().or(z.literal(""))
  })
  .superRefine((val, ctx) => {
    const exp = new Date(val.expiryDate);
    if (Number.isNaN(exp.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid expiry date",
        path: ["expiryDate"]
      });
    }
    if (val.manufactureDate) {
      const mfg = new Date(val.manufactureDate);
      if (Number.isNaN(mfg.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid manufacture date",
          path: ["manufactureDate"]
        });
      } else if (!Number.isNaN(exp.getTime()) && mfg.getTime() >= exp.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Expiry date must be after manufacture date",
          path: ["expiryDate"]
        });
      }
    }
  });

export type CreateBatchInput = z.infer<typeof createBatchSchema>;

export const adjustBatchStockSchema = z.object({
  adjustmentType: z.enum(MANUAL_ADJUSTMENT_TYPES),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  reason: z.string().trim().min(3, "Reason is required for inventory adjustments").max(300)
});

export type AdjustBatchStockInput = z.infer<typeof adjustBatchStockSchema>;

export const batchQuerySchema = z.object({
  medicineId: z.string().trim().optional(),
  status: z.enum(BATCH_STATUSES).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});

export type BatchQuery = z.infer<typeof batchQuerySchema>;

export const fefoPreviewQuerySchema = z.object({
  medicineId: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1)
});

export type FefoPreviewQuery = z.infer<typeof fefoPreviewQuerySchema>;

export interface BatchListItem {
  id: string;
  medicineId: string;
  medicineName: string;
  medicineSku: string;
  supplierId: string | null;
  supplierName: string | null;
  batchNumber: string;
  manufactureDate: string | null;
  expiryDate: string;
  daysUntilExpiry: number;
  quantityReceived: number;
  quantityAvailable: number;
  quantityReserved: number;
  sellableQuantity: number;
  purchasePrice: number;
  mrp: number;
  salePrice: number;
  rackLocation: string;
  notes: string;
  isActive: boolean;
  status: (typeof BATCH_STATUSES)[number];
  createdAt: string;
}
