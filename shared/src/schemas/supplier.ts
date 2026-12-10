import { z } from "zod";
import { GSTIN_REGEX, STATE_CODE_REGEX } from "./settings.js";

export const supplierInputSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required").max(150),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_REGEX, "Invalid 15-character Indian GSTIN")
    .optional()
    .or(z.literal("")),
  drugLicenseNumber: z.string().trim().max(100).optional().or(z.literal("")),
  contactPerson: z.string().trim().max(100).optional().or(z.literal("")),
  phone: z.string().trim().min(8, "Valid phone number is required").max(20),
  email: z.string().trim().toLowerCase().email().optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  stateCode: z
    .string()
    .trim()
    .regex(STATE_CODE_REGEX, "State code must be 2 digits")
    .optional()
    .or(z.literal("")),
  isActive: z.boolean().default(true)
});

export type SupplierInput = z.infer<typeof supplierInputSchema>;

export const supplierResponseSchema = supplierInputSchema.extend({
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export type SupplierResponse = z.infer<typeof supplierResponseSchema>;
