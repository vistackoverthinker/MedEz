import { z } from "zod";
import { GUJARAT_STATE_CODE } from "../constants/domain.js";

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
export const STATE_CODE_REGEX = /^[0-9]{2}$/;

export const companySettingsInputSchema = z.object({
  companyName: z.string().trim().min(2).max(150),
  legalName: z.string().trim().min(2).max(200),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_REGEX, "Invalid 15-character Indian GSTIN")
    .optional()
    .or(z.literal("")),
  drugLicenseForm20B: z.string().trim().max(100).optional().or(z.literal("")),
  drugLicenseForm21B: z.string().trim().max(100).optional().or(z.literal("")),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100).default("Gujarat"),
  stateCode: z.string().trim().regex(STATE_CODE_REGEX, "State code must be 2 digits").default(GUJARAT_STATE_CODE),
  pincode: z.string().trim().regex(PINCODE_REGEX, "Pincode must be 6 digits"),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().toLowerCase().email(),
  invoicePrefix: z.string().trim().min(2).max(16).toUpperCase().default("MEZ"),
  creditNotePrefix: z.string().trim().min(2).max(16).toUpperCase().default("MEZ-CN"),
  defaultLowStockThreshold: z.coerce.number().int().min(0).max(100000).default(20),
  nearExpiryDays: z.coerce.number().int().min(1).max(365).default(90),
  bankName: z.string().trim().max(120).optional().or(z.literal("")),
  accountNumber: z.string().trim().max(40).optional().or(z.literal("")),
  ifscCode: z.string().trim().toUpperCase().max(20).optional().or(z.literal("")),
  branch: z.string().trim().max(120).optional().or(z.literal("")),
  termsAndConditions: z.string().trim().max(2000).optional().or(z.literal(""))
});

export type CompanySettingsInput = z.infer<typeof companySettingsInputSchema>;

export const companySettingsResponseSchema = companySettingsInputSchema.extend({
  id: z.string(),
  updatedAt: z.string()
});

export type CompanySettingsResponse = z.infer<typeof companySettingsResponseSchema>;
