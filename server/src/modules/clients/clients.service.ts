import mongoose from "mongoose";
import type {
  ClientListItem,
  ClientPricingInput,
  ClientPricingItem,
  ClientQuery,
  CreateClientWithUserInput,
  PortalUserProvisionInput,
  UpdateClientInput,
  UpdateClientStatusInput,
  UserListItem
} from "@medez/shared";
import { AuditLogModel } from "../../models/AuditLog.js";
import { ClientModel, type IClient } from "../../models/Client.js";
import { ClientPricingModel } from "../../models/ClientPricing.js";
import { MedicineModel } from "../../models/Medicine.js";
import { UserModel } from "../../models/User.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { hashPassword } from "../../utils/password.js";
import { runInTransaction } from "../../utils/transaction.js";
import { recordAuditLog } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";

function toClientListItem(doc: { _id: unknown } & IClient): ClientListItem {
  return {
    id: String(doc._id),
    clientCode: doc.clientCode,
    pharmacyName: doc.pharmacyName,
    legalName: doc.legalName ?? "",
    ownerName: doc.ownerName,
    phone: doc.phone,
    whatsappNumber: doc.whatsappNumber ?? "",
    email: doc.email,
    gstin: doc.gstin ?? "",
    drugLicenseNumber: doc.drugLicenseNumber,
    addressLine1: doc.addressLine1,
    addressLine2: doc.addressLine2 ?? "",
    city: doc.city,
    state: doc.state,
    stateCode: doc.stateCode,
    pincode: doc.pincode,
    creditLimit: doc.creditLimit,
    paymentTermsDays: doc.paymentTermsDays,
    notes: doc.notes ?? "",
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString()
  };
}

export async function listClients(query: ClientQuery): Promise<{
  items: ClientListItem[];
  total: number;
  page: number;
  limit: number;
}> {
  const filter: Record<string, unknown> = {};
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive;
  }
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { clientCode: regex },
      { pharmacyName: regex },
      { ownerName: regex },
      { city: regex },
      { gstin: regex }
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    ClientModel.find(filter).sort({ pharmacyName: 1 }).skip(skip).limit(query.limit).lean(),
    ClientModel.countDocuments(filter)
  ]);

  return {
    items: docs.map(toClientListItem),
    total,
    page: query.page,
    limit: query.limit
  };
}

export async function createClient(
  input: CreateClientWithUserInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<{ client: ClientListItem; createdUserEmail: string | null }> {
  const code = input.clientCode.toUpperCase();
  const existingCode = await ClientModel.findOne({ clientCode: code }).select("_id").lean();
  if (existingCode) {
    throw new AppError(409, "CLIENT_CODE_EXISTS", `Client code ${code} already exists`);
  }

  if (input.initialUser) {
    const existingEmail = await UserModel.findOne({ email: input.initialUser.email })
      .select("_id")
      .lean();
    if (existingEmail) {
      throw new AppError(409, "EMAIL_EXISTS", `User email ${input.initialUser.email} already exists`);
    }
  }

  const { initialUser, ...clientPayload } = input;

  return runInTransaction(async (session) => {
    const [createdClient] = await ClientModel.create(
      [
        {
          ...clientPayload,
          clientCode: code,
          legalName: clientPayload.legalName || undefined,
          whatsappNumber: clientPayload.whatsappNumber || undefined,
          gstin: clientPayload.gstin || undefined,
          addressLine2: clientPayload.addressLine2 || undefined,
          notes: clientPayload.notes || undefined
        }
      ],
      { session }
    );

    if (!createdClient) {
      throw new Error("Failed to create client");
    }

    let createdUserEmail: string | null = null;
    if (initialUser) {
      const passwordHash = await hashPassword(initialUser.password);
      const [createdUser] = await UserModel.create(
        [
          {
            email: initialUser.email,
            passwordHash,
            name: initialUser.name,
            phone: initialUser.phone || undefined,
            role: "pharmacy_client",
            clientId: createdClient._id,
            isActive: createdClient.isActive
          }
        ],
        { session }
      );
      createdUserEmail = createdUser?.email ?? initialUser.email;
    }

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "CLIENT_CREATED",
          entityType: "client",
          entityId: String(createdClient._id),
          clientId: createdClient._id,
          metadata: {
            clientCode: createdClient.clientCode,
            pharmacyName: createdClient.pharmacyName,
            createdUserEmail
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return {
      client: toClientListItem(createdClient),
      createdUserEmail
    };
  });
}

export async function getClientDetail(clientId: string): Promise<{
  client: ClientListItem;
  users: UserListItem[];
  pricing: ClientPricingItem[];
}> {
  if (!mongoose.isValidObjectId(clientId)) {
    throw new AppError(400, "INVALID_CLIENT_ID", "Invalid client ID");
  }

  const clientObjId = new mongoose.Types.ObjectId(clientId);
  const [clientDoc, userDocs, pricingDocs] = await Promise.all([
    ClientModel.findById(clientObjId).lean(),
    UserModel.find({ clientId: clientObjId })
      .select("email name phone role clientId isActive lastLoginAt createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    ClientPricingModel.find({ clientId: clientObjId })
      .populate("medicineId", "sku name packSize mrp defaultSalePrice")
      .sort({ updatedAt: -1 })
      .lean()
  ]);

  if (!clientDoc) {
    throw new AppError(404, "CLIENT_NOT_FOUND", "Pharmacy client not found");
  }

  const users: UserListItem[] = userDocs.map((u) => ({
    id: String(u._id),
    email: u.email,
    name: u.name,
    phone: u.phone,
    role: u.role,
    clientId: u.clientId ? String(u.clientId) : null,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    createdAt: u.createdAt.toISOString()
  }));

  const pricing: ClientPricingItem[] = pricingDocs.map((p) => {
    const med = p.medicineId as unknown as {
      _id: unknown;
      sku?: string;
      name?: string;
      packSize?: string;
      mrp?: number;
      defaultSalePrice?: number;
    } | null;
    return {
      id: String(p._id),
      clientId: String(p.clientId),
      medicineId: med ? String(med._id) : String(p.medicineId),
      medicineSku: med?.sku ?? "",
      medicineName: med?.name ?? "Unknown Medicine",
      packSize: med?.packSize ?? "",
      mrp: med?.mrp ?? 0,
      defaultSalePrice: med?.defaultSalePrice ?? 0,
      customPrice: p.customPrice,
      isActive: p.isActive,
      notes: p.notes ?? "",
      updatedAt: p.updatedAt.toISOString()
    };
  });

  return {
    client: toClientListItem(clientDoc),
    users,
    pricing
  };
}

export async function updateClient(
  clientId: string,
  input: UpdateClientInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<ClientListItem> {
  if (!mongoose.isValidObjectId(clientId)) {
    throw new AppError(400, "INVALID_CLIENT_ID", "Invalid client ID");
  }

  if (input.clientCode) {
    const duplicate = await ClientModel.findOne({
      clientCode: input.clientCode.toUpperCase(),
      _id: { $ne: new mongoose.Types.ObjectId(clientId) }
    })
      .select("_id")
      .lean();
    if (duplicate) {
      throw new AppError(409, "CLIENT_CODE_EXISTS", `Client code ${input.clientCode} is already in use`);
    }
  }

  const updated = await ClientModel.findByIdAndUpdate(
    clientId,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError(404, "CLIENT_NOT_FOUND", "Pharmacy client not found");
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "CLIENT_UPDATED",
    entityType: "client",
    entityId: String(updated._id),
    clientId: String(updated._id),
    metadata: { clientCode: updated.clientCode, pharmacyName: updated.pharmacyName },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return toClientListItem(updated);
}

export async function updateClientStatus(
  clientId: string,
  input: UpdateClientStatusInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<ClientListItem> {
  if (!mongoose.isValidObjectId(clientId)) {
    throw new AppError(400, "INVALID_CLIENT_ID", "Invalid client ID");
  }

  return runInTransaction(async (session) => {
    const client = await ClientModel.findById(clientId).session(session);
    if (!client) {
      throw new AppError(404, "CLIENT_NOT_FOUND", "Pharmacy client not found");
    }

    client.isActive = input.isActive;
    await client.save({ session });

    if (!input.isActive) {
      await UserModel.updateMany(
        { clientId: client._id },
        { $set: { refreshTokenHash: null } },
        { session }
      );
    }

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: input.isActive ? "CLIENT_ACTIVATED" : "CLIENT_DEACTIVATED",
          entityType: "client",
          entityId: String(client._id),
          clientId: client._id,
          metadata: { clientCode: client.clientCode, isActive: client.isActive },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return toClientListItem(client);
  });
}

export async function addPortalUserToClient(
  clientId: string,
  input: PortalUserProvisionInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<UserListItem> {
  if (!mongoose.isValidObjectId(clientId)) {
    throw new AppError(400, "INVALID_CLIENT_ID", "Invalid client ID");
  }

  const client = await ClientModel.findById(clientId).select("_id isActive").lean();
  if (!client) {
    throw new AppError(404, "CLIENT_NOT_FOUND", "Pharmacy client not found");
  }

  const existing = await UserModel.findOne({ email: input.email }).select("_id").lean();
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "A user with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);
  const created = await UserModel.create({
    email: input.email,
    passwordHash,
    name: input.name,
    phone: input.phone || undefined,
    role: "pharmacy_client",
    clientId: client._id,
    isActive: true
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "CLIENT_PORTAL_USER_CREATED",
    entityType: "user",
    entityId: String(created._id),
    clientId: String(client._id),
    metadata: { email: created.email },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return {
    id: String(created._id),
    email: created.email,
    name: created.name,
    phone: created.phone,
    role: created.role,
    clientId: String(client._id),
    isActive: created.isActive,
    lastLoginAt: null,
    createdAt: created.createdAt.toISOString()
  };
}

export async function upsertClientPricing(
  clientId: string,
  input: ClientPricingInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<ClientPricingItem> {
  if (!mongoose.isValidObjectId(clientId) || !mongoose.isValidObjectId(input.medicineId)) {
    throw new AppError(400, "INVALID_ID", "Invalid client or medicine ID");
  }

  const [client, medicine] = await Promise.all([
    ClientModel.findById(clientId).select("_id clientCode").lean(),
    MedicineModel.findById(input.medicineId)
      .select("_id sku name packSize mrp defaultSalePrice")
      .lean()
  ]);

  if (!client) {
    throw new AppError(404, "CLIENT_NOT_FOUND", "Pharmacy client not found");
  }
  if (!medicine) {
    throw new AppError(404, "MEDICINE_NOT_FOUND", "Medicine not found");
  }

  const doc = await ClientPricingModel.findOneAndUpdate(
    { clientId: client._id, medicineId: medicine._id },
    {
      $set: {
        customPrice: input.customPrice,
        notes: input.notes || undefined,
        isActive: input.isActive,
        updatedByUserId: new mongoose.Types.ObjectId(actor.id),
        updatedByEmail: actor.email
      }
    },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  if (!doc) {
    throw new Error("Failed to save client pricing");
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "CLIENT_PRICING_UPSERTED",
    entityType: "client_pricing",
    entityId: String(doc._id),
    clientId: String(client._id),
    metadata: {
      clientCode: client.clientCode,
      medicineSku: medicine.sku,
      customPrice: doc.customPrice,
      isActive: doc.isActive
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return {
    id: String(doc._id),
    clientId: String(client._id),
    medicineId: String(medicine._id),
    medicineSku: medicine.sku,
    medicineName: medicine.name,
    packSize: medicine.packSize,
    mrp: medicine.mrp,
    defaultSalePrice: medicine.defaultSalePrice,
    customPrice: doc.customPrice,
    isActive: doc.isActive,
    notes: doc.notes ?? "",
    updatedAt: doc.updatedAt.toISOString()
  };
}

export async function removeClientPricing(
  clientId: string,
  medicineId: string,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<void> {
  if (!mongoose.isValidObjectId(clientId) || !mongoose.isValidObjectId(medicineId)) {
    throw new AppError(400, "INVALID_ID", "Invalid client or medicine ID");
  }

  const deleted = await ClientPricingModel.findOneAndDelete({
    clientId: new mongoose.Types.ObjectId(clientId),
    medicineId: new mongoose.Types.ObjectId(medicineId)
  }).lean();

  if (!deleted) {
    throw new AppError(404, "PRICING_NOT_FOUND", "Client pricing override not found");
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "CLIENT_PRICING_REMOVED",
    entityType: "client_pricing",
    entityId: String(deleted._id),
    clientId,
    metadata: { medicineId },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });
}
