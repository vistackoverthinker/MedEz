import mongoose from "mongoose";
import type { SupplierInput, SupplierResponse } from "@medez/shared";
import { SupplierModel, type ISupplier } from "../../models/Supplier.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { recordAuditLog } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";

function toSupplierResponse(doc: { _id: unknown } & ISupplier): SupplierResponse {
  return {
    id: String(doc._id),
    name: doc.name,
    gstin: doc.gstin ?? "",
    drugLicenseNumber: doc.drugLicenseNumber ?? "",
    contactPerson: doc.contactPerson ?? "",
    phone: doc.phone,
    email: doc.email ?? "",
    address: doc.address ?? "",
    city: doc.city ?? "",
    state: doc.state ?? "",
    stateCode: doc.stateCode ?? "",
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString()
  };
}

export async function listSuppliers(includeInactive = true): Promise<SupplierResponse[]> {
  const filter = includeInactive ? {} : { isActive: true };
  const docs = await SupplierModel.find(filter).sort({ name: 1 }).lean();
  return docs.map(toSupplierResponse);
}

export async function createSupplier(
  input: SupplierInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<SupplierResponse> {
  const created = await SupplierModel.create({
    ...input,
    gstin: input.gstin || undefined,
    drugLicenseNumber: input.drugLicenseNumber || undefined,
    contactPerson: input.contactPerson || undefined,
    email: input.email || undefined,
    address: input.address || undefined,
    city: input.city || undefined,
    state: input.state || undefined,
    stateCode: input.stateCode || undefined
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "SUPPLIER_CREATED",
    entityType: "supplier",
    entityId: String(created._id),
    metadata: { name: created.name },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return toSupplierResponse(created);
}

export async function updateSupplier(
  supplierId: string,
  input: Partial<SupplierInput>,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<SupplierResponse> {
  if (!mongoose.isValidObjectId(supplierId)) {
    throw new AppError(400, "INVALID_SUPPLIER_ID", "Invalid supplier ID");
  }

  const updated = await SupplierModel.findByIdAndUpdate(
    supplierId,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError(404, "SUPPLIER_NOT_FOUND", "Supplier not found");
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "SUPPLIER_UPDATED",
    entityType: "supplier",
    entityId: String(updated._id),
    metadata: { name: updated.name, isActive: updated.isActive },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return toSupplierResponse(updated);
}
