import { z } from "zod";
import { MOVEMENT_TYPES } from "../constants/domain.js";

export const movementQuerySchema = z.object({
  medicineId: z.string().trim().optional(),
  batchId: z.string().trim().optional(),
  movementType: z.enum(MOVEMENT_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30)
});

export type MovementQuery = z.infer<typeof movementQuerySchema>;

export interface InventoryMovementItem {
  id: string;
  medicineId: string;
  medicineName: string;
  medicineSku: string;
  batchId: string;
  batchNumber: string;
  movementType: (typeof MOVEMENT_TYPES)[number];
  quantityDelta: number;
  balanceAfter: number;
  referenceType?: string;
  referenceId?: string;
  reason: string;
  actorEmail?: string;
  createdAt: string;
}
