import { z } from "zod";

export const MEDICINE_REQUEST_STATUSES = [
  "pending",
  "acknowledged",
  "sourcing",
  "available",
  "unavailable",
  "fulfilled"
] as const;

export type MedicineRequestStatus = (typeof MEDICINE_REQUEST_STATUSES)[number];

export const MEDICINE_REQUEST_URGENCIES = ["normal", "urgent"] as const;
export type MedicineRequestUrgency = (typeof MEDICINE_REQUEST_URGENCIES)[number];

export const createMedicineRequestSchema = z.object({
  medicineId: z.string().trim().optional().nullable(),
  requestedMedicineName: z.string().trim().min(2, "Medicine name is required").max(180),
  genericName: z.string().trim().max(220).optional().or(z.literal("")),
  manufacturer: z.string().trim().max(150).optional().or(z.literal("")),
  packSize: z.string().trim().max(80).optional().or(z.literal("")),
  requestedQuantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(100000),
  urgency: z.enum(MEDICINE_REQUEST_URGENCIES).default("normal"),
  notes: z.string().trim().max(500).optional().or(z.literal(""))
});

export type CreateMedicineRequestInput = z.infer<typeof createMedicineRequestSchema>;

export const respondMedicineRequestSchema = z.object({
  status: z.enum(MEDICINE_REQUEST_STATUSES),
  distributorResponse: z.string().trim().min(2, "Response message is required").max(500),
  expectedAvailabilityDate: z.string().trim().optional().nullable(),
  quotedUnitPrice: z
    .union([z.coerce.number().min(0), z.literal(""), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === undefined ? null : v))
});

export type RespondMedicineRequestInput = z.infer<typeof respondMedicineRequestSchema>;

export const medicineRequestQuerySchema = z.object({
  status: z.enum(MEDICINE_REQUEST_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});

export type MedicineRequestQuery = z.infer<typeof medicineRequestQuerySchema>;

export interface MedicineRequestView {
  id: string;
  requestNumber: string;
  clientId: string;
  clientCode: string;
  pharmacyName: string;
  requestedByEmail: string;
  medicineId: string | null;
  requestedMedicineName: string;
  genericName: string;
  manufacturer: string;
  packSize: string;
  requestedQuantity: number;
  urgency: MedicineRequestUrgency;
  notes: string;
  status: MedicineRequestStatus;
  distributorResponse: string;
  expectedAvailabilityDate: string | null;
  quotedUnitPrice: number | null;
  respondedByEmail: string;
  respondedAt: string | null;
  createdAt: string;
}
