import { z } from "zod";
import { GUJARAT_STATE_CODE } from "../constants/domain.js";
import { GSTIN_REGEX, PINCODE_REGEX, STATE_CODE_REGEX } from "./settings.js";

export const portalUserProvisionSchema = z.object({
  name: z.string().trim().min(2, "Contact user name is required").max(100),
  email: z.string().trim().toLowerCase().email("Valid login email is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  phone: z.string().trim().min(8).max(20).optional().or(z.literal(""))
});

export const clientInputSchema = z.object({
  clientCode: z.string().trim().toUpperCase().min(2, "Client code is required").max(32),
  pharmacyName: z.string().trim().min(2, "Pharmacy name is required").max(180),
  legalName: z.string().trim().max(200).optional().or(z.literal("")),
  ownerName: z.string().trim().min(2, "Owner / contact name is required").max(120),
  phone: z.string().trim().min(8, "Phone number is required").max(20),
  whatsappNumber: z.string().trim().max(20).optional().or(z.literal("")),
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_REGEX, "Invalid 15-character Indian GSTIN")
    .optional()
    .or(z.literal("")),
  drugLicenseNumber: z.string().trim().min(3, "Drug license number is required").max(100),
  addressLine1: z.string().trim().min(3, "Address is required").max(200),
  addressLine2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().min(2).max(100).default("Gujarat"),
  stateCode: z
    .string()
    .trim()
    .regex(STATE_CODE_REGEX, "State code must be 2 digits")
    .default(GUJARAT_STATE_CODE),
  pincode: z.string().trim().regex(PINCODE_REGEX, "Pincode must be 6 digits"),
  creditLimit: z.coerce.number().min(0, "Credit limit cannot be negative").default(0),
  paymentTermsDays: z.coerce.number().int().min(0).max(365).default(30),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  isActive: z.boolean().default(true)
});

export const createClientWithUserSchema = clientInputSchema.extend({
  initialUser: portalUserProvisionSchema.optional()
});

export type ClientInput = z.infer<typeof clientInputSchema>;
export type CreateClientWithUserInput = z.infer<typeof createClientWithUserSchema>;
export type PortalUserProvisionInput = z.infer<typeof portalUserProvisionSchema>;

export const updateClientSchema = clientInputSchema.partial();
export type UpdateClientInput = z.infer<typeof updateClientSchema>;

export const updateClientStatusSchema = z.object({
  isActive: z.boolean()
});
export type UpdateClientStatusInput = z.infer<typeof updateClientStatusSchema>;

export const clientQuerySchema = z.object({
  search: z.string().trim().optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});
export type ClientQuery = z.infer<typeof clientQuerySchema>;

export const clientPricingInputSchema = z.object({
  medicineId: z.string().trim().min(1, "Medicine is required"),
  customPrice: z.coerce.number().min(0, "Custom price cannot be negative"),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
  isActive: z.boolean().default(true)
});
export type ClientPricingInput = z.infer<typeof clientPricingInputSchema>;

export interface ClientListItem {
  id: string;
  clientCode: string;
  pharmacyName: string;
  legalName: string;
  ownerName: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  gstin: string;
  drugLicenseNumber: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  creditLimit: number;
  paymentTermsDays: number;
  notes: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClientPricingItem {
  id: string;
  clientId: string;
  medicineId: string;
  medicineSku: string;
  medicineName: string;
  packSize: string;
  mrp: number;
  defaultSalePrice: number;
  customPrice: number;
  isActive: boolean;
  notes: string;
  updatedAt: string;
}
