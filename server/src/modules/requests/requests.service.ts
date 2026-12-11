import crypto from "node:crypto";
import mongoose from "mongoose";
import type {
  CreateMedicineRequestInput,
  MedicineRequestQuery,
  MedicineRequestView,
  RespondMedicineRequestInput
} from "@medez/shared";
import { AuditLogModel } from "../../models/AuditLog.js";
import { ClientModel } from "../../models/Client.js";
import { MedicineRequestModel, type IMedicineRequest } from "../../models/MedicineRequest.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { runInTransaction } from "../../utils/transaction.js";
import type { RequestMeta } from "../auth/auth.service.js";
import { createNotificationInSession } from "../notifications/notifications.service.js";

function generateRequestNumber(): string {
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `REQ-${y}${m}-${suffix}`;
}

function toView(doc: { _id: unknown } & IMedicineRequest): MedicineRequestView {
  return {
    id: String(doc._id),
    requestNumber: doc.requestNumber,
    clientId: String(doc.clientId),
    clientCode: doc.clientCode,
    pharmacyName: doc.pharmacyName,
    requestedByEmail: doc.requestedByEmail,
    medicineId: doc.medicineId ? String(doc.medicineId) : null,
    requestedMedicineName: doc.requestedMedicineName,
    genericName: doc.genericName ?? "",
    manufacturer: doc.manufacturer ?? "",
    packSize: doc.packSize ?? "",
    requestedQuantity: doc.requestedQuantity,
    urgency: doc.urgency,
    notes: doc.notes ?? "",
    status: doc.status,
    distributorResponse: doc.distributorResponse ?? "",
    expectedAvailabilityDate: doc.expectedAvailabilityDate
      ? doc.expectedAvailabilityDate.toISOString()
      : null,
    quotedUnitPrice: doc.quotedUnitPrice,
    respondedByEmail: doc.respondedByEmail ?? "",
    respondedAt: doc.respondedAt ? doc.respondedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString()
  };
}

export async function createMedicineRequest(
  clientId: string,
  input: CreateMedicineRequestInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<MedicineRequestView> {
  if (!mongoose.isValidObjectId(clientId)) {
    throw new AppError(400, "INVALID_CLIENT_ID", "Invalid client ID");
  }

  let medicineObjectId: mongoose.Types.ObjectId | null = null;
  if (input.medicineId) {
    if (!mongoose.isValidObjectId(input.medicineId)) {
      throw new AppError(400, "INVALID_MEDICINE_ID", "Invalid medicine ID");
    }
    medicineObjectId = new mongoose.Types.ObjectId(input.medicineId);
  }

  const client = await ClientModel.findById(clientId).select("clientCode pharmacyName isActive").lean();
  if (!client || !client.isActive) {
    throw new AppError(403, "CLIENT_INACTIVE", "Pharmacy client account is not active");
  }

  return runInTransaction(async (session) => {
    const [created] = await MedicineRequestModel.create(
      [
        {
          requestNumber: generateRequestNumber(),
          clientId: client._id,
          clientCode: client.clientCode,
          pharmacyName: client.pharmacyName,
          requestedByUserId: new mongoose.Types.ObjectId(actor.id),
          requestedByEmail: actor.email,
          medicineId: medicineObjectId,
          requestedMedicineName: input.requestedMedicineName,
          genericName: input.genericName || undefined,
          manufacturer: input.manufacturer || undefined,
          packSize: input.packSize || undefined,
          requestedQuantity: input.requestedQuantity,
          urgency: input.urgency,
          notes: input.notes || undefined,
          status: "pending"
        }
      ],
      { session }
    );

    if (!created) {
      throw new Error("Failed to create medicine request");
    }

    await createNotificationInSession({
      session,
      recipientRole: "distributor_admin",
      clientId: null,
      title: `Medicine Request ${created.requestNumber}`,
      message: `${client.pharmacyName} requested ${created.requestedQuantity} × ${created.requestedMedicineName} (${created.urgency}).`,
      type: "medicine_request",
      entityType: "medicine_request",
      entityId: String(created._id)
    });

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "MEDICINE_REQUEST_CREATED",
          entityType: "medicine_request",
          entityId: String(created._id),
          clientId: client._id,
          metadata: {
            requestNumber: created.requestNumber,
            requestedMedicineName: created.requestedMedicineName,
            requestedQuantity: created.requestedQuantity
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return toView(created);
  });
}

export async function listMedicineRequests(
  query: MedicineRequestQuery,
  scopedClientId?: string
): Promise<{
  items: MedicineRequestView[];
  total: number;
  page: number;
  limit: number;
}> {
  const filter: Record<string, unknown> = {};
  if (scopedClientId) {
    filter.clientId = new mongoose.Types.ObjectId(scopedClientId);
  }
  if (query.status) {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    MedicineRequestModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    MedicineRequestModel.countDocuments(filter)
  ]);

  return {
    items: docs.map(toView),
    total,
    page: query.page,
    limit: query.limit
  };
}

export async function respondToMedicineRequest(
  requestId: string,
  input: RespondMedicineRequestInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<MedicineRequestView> {
  if (!mongoose.isValidObjectId(requestId)) {
    throw new AppError(400, "INVALID_REQUEST_ID", "Invalid request ID");
  }

  return runInTransaction(async (session) => {
    const reqDoc = await MedicineRequestModel.findById(requestId).session(session);
    if (!reqDoc) {
      throw new AppError(404, "MEDICINE_REQUEST_NOT_FOUND", "Medicine request not found");
    }

    reqDoc.status = input.status;
    reqDoc.distributorResponse = input.distributorResponse;
    reqDoc.expectedAvailabilityDate = input.expectedAvailabilityDate
      ? new Date(input.expectedAvailabilityDate)
      : null;
    reqDoc.quotedUnitPrice = input.quotedUnitPrice ?? null;
    reqDoc.respondedByUserId = new mongoose.Types.ObjectId(actor.id);
    reqDoc.respondedByEmail = actor.email;
    reqDoc.respondedAt = new Date();
    await reqDoc.save({ session });

    await createNotificationInSession({
      session,
      recipientRole: "pharmacy_client",
      clientId: String(reqDoc.clientId),
      title: `Request ${reqDoc.requestNumber} Updated (${reqDoc.status})`,
      message: input.distributorResponse,
      type: "medicine_request",
      entityType: "medicine_request",
      entityId: String(reqDoc._id)
    });

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "MEDICINE_REQUEST_RESPONDED",
          entityType: "medicine_request",
          entityId: String(reqDoc._id),
          clientId: reqDoc.clientId,
          metadata: {
            requestNumber: reqDoc.requestNumber,
            status: reqDoc.status
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return toView(reqDoc);
  });
}
