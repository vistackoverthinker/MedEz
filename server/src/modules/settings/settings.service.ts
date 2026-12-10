import type { CompanySettingsInput, CompanySettingsResponse } from "@medez/shared";
import { CompanySettingsModel, type ICompanySettings } from "../../models/CompanySettings.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { recordAuditLog } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";

function toSettingsResponse(doc: { _id: unknown } & ICompanySettings): CompanySettingsResponse {
  return {
    id: String(doc._id),
    companyName: doc.companyName,
    legalName: doc.legalName,
    gstin: doc.gstin ?? "",
    drugLicenseForm20B: doc.drugLicenseForm20B ?? "",
    drugLicenseForm21B: doc.drugLicenseForm21B ?? "",
    addressLine1: doc.addressLine1,
    addressLine2: doc.addressLine2 ?? "",
    city: doc.city,
    state: doc.state,
    stateCode: doc.stateCode,
    pincode: doc.pincode,
    phone: doc.phone,
    email: doc.email,
    invoicePrefix: doc.invoicePrefix,
    creditNotePrefix: doc.creditNotePrefix,
    defaultLowStockThreshold: doc.defaultLowStockThreshold,
    nearExpiryDays: doc.nearExpiryDays,
    bankName: doc.bankName ?? "",
    accountNumber: doc.accountNumber ?? "",
    ifscCode: doc.ifscCode ?? "",
    branch: doc.branch ?? "",
    termsAndConditions: doc.termsAndConditions ?? "",
    updatedAt: doc.updatedAt.toISOString()
  };
}

export async function getCompanySettings(): Promise<CompanySettingsResponse | null> {
  const doc = await CompanySettingsModel.findOne({ singletonKey: "primary" }).lean();
  if (!doc) {
    return null;
  }
  return toSettingsResponse(doc);
}

export async function upsertCompanySettings(
  input: CompanySettingsInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<CompanySettingsResponse> {
  const doc = await CompanySettingsModel.findOneAndUpdate(
    { singletonKey: "primary" },
    { $set: { ...input, singletonKey: "primary" } },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  if (!doc) {
    throw new Error("Failed to persist company settings");
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "COMPANY_SETTINGS_UPDATED",
    entityType: "company_settings",
    entityId: String(doc._id),
    metadata: {
      companyName: doc.companyName,
      stateCode: doc.stateCode,
      invoicePrefix: doc.invoicePrefix
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return toSettingsResponse(doc);
}

export async function getDistributorPublicInfo() {
  const doc = await CompanySettingsModel.findOne({ singletonKey: "primary" })
    .select(
      "companyName legalName gstin drugLicenseForm20B drugLicenseForm21B addressLine1 addressLine2 city state stateCode pincode phone email bankName accountNumber ifscCode branch termsAndConditions"
    )
    .lean();

  return doc ?? null;
}
