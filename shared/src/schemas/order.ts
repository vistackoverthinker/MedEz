import { z } from "zod";
import {
  DOSAGE_FORMS,
  GST_RATES,
  MEDICINE_UNITS,
  ORDER_STATUSES,
  SCHEDULE_TYPES,
  type OrderStatus
} from "../constants/domain.js";

export const catalogueQuerySchema = z.object({
  search: z.string().trim().optional(),
  inStockOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30)
});

export type CatalogueQuery = z.infer<typeof catalogueQuerySchema>;

export interface ClientCatalogueItem {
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
  mrp: number;
  unitPrice: number;
  baseSalePrice: number;
  isCustomPrice: boolean;
  requiresColdChain: boolean;
  sellableQuantity: number;
  inStock: boolean;
}

export const submitOrderSchema = z.object({
  items: z
    .array(
      z.object({
        medicineId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(100000)
      })
    )
    .min(1, "Order must contain at least one medicine"),
  clientNotes: z.string().trim().max(500).optional().or(z.literal(""))
});

export type SubmitOrderInput = z.infer<typeof submitOrderSchema>;

export const orderListQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});

export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

export const reviewOrderSchema = z.object({
  action: z.enum(["under_review", "reject"]),
  distributorNotes: z.string().trim().max(500).optional().or(z.literal(""))
}).superRefine((val, ctx) => {
  if (val.action === "reject" && (!val.distributorNotes || val.distributorNotes.trim().length < 3)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Rejection reason is required (minimum 3 characters)",
      path: ["distributorNotes"]
    });
  }
});

export type ReviewOrderInput = z.infer<typeof reviewOrderSchema>;

export const confirmOrderSchema = z.object({
  distributorNotes: z.string().trim().max(500).optional().or(z.literal("")),
  autoGenerateInvoice: z.boolean().default(true),
  approvedQuantities: z
    .array(
      z.object({
        orderItemId: z.string().trim().min(1),
        approvedQuantity: z.coerce.number().int().min(0)
      })
    )
    .optional()
});

export type ConfirmOrderInput = z.infer<typeof confirmOrderSchema>;

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(400).optional().or(z.literal(""))
});

export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

export interface OrderBatchAllocationView {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  reserved: boolean;
  deducted: boolean;
}

export interface OrderItemView {
  id: string;
  medicineId: string;
  medicineSku: string;
  medicineName: string;
  genericName: string;
  packSize: string;
  unit: string;
  hsnCode: string;
  gstRate: number;
  requestedQuantity: number;
  approvedQuantity: number;
  unitPrice: number;
  isCustomPrice: boolean;
  lineSubtotal: number;
  batchAllocations: OrderBatchAllocationView[];
}

export interface OrderSummaryView {
  id: string;
  orderNumber: string;
  clientId: string;
  clientCode: string;
  pharmacyName: string;
  placedByEmail: string;
  status: OrderStatus;
  subtotal: number;
  estimatedTaxTotal: number;
  estimatedGrandTotal: number;
  clientNotes: string;
  distributorNotes: string;
  itemCount: number;
  confirmedAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface OrderDetailView extends OrderSummaryView {
  items: OrderItemView[];
}
