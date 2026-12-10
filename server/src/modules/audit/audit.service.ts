import mongoose from "mongoose";
import type { AuditLogItem, AuditLogQuery, UserRole } from "@medez/shared";
import { AuditLogModel } from "../../models/AuditLog.js";

export interface RecordAuditParams {
  actorUserId?: string | null;
  actorRole: UserRole | "system";
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  clientId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
  await AuditLogModel.create({
    actorUserId: params.actorUserId ? new mongoose.Types.ObjectId(params.actorUserId) : null,
    actorRole: params.actorRole,
    actorEmail: params.actorEmail,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    clientId: params.clientId ? new mongoose.Types.ObjectId(params.clientId) : null,
    metadata: params.metadata,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent
  });
}

export async function listAuditLogs(query: AuditLogQuery): Promise<{
  items: AuditLogItem[];
  page: number;
  limit: number;
  total: number;
}> {
  const filter: Record<string, unknown> = {};
  if (query.action) {
    filter.action = query.action;
  }
  if (query.entityType) {
    filter.entityType = query.entityType;
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    AuditLogModel.countDocuments(filter)
  ]);

  const items: AuditLogItem[] = docs.map((doc) => ({
    id: String(doc._id),
    actorUserId: doc.actorUserId ? String(doc.actorUserId) : null,
    actorRole: doc.actorRole,
    actorEmail: doc.actorEmail,
    action: doc.action,
    entityType: doc.entityType,
    entityId: doc.entityId,
    clientId: doc.clientId ? String(doc.clientId) : null,
    metadata: doc.metadata,
    ipAddress: doc.ipAddress,
    createdAt: doc.createdAt.toISOString()
  }));

  return {
    items,
    page: query.page,
    limit: query.limit,
    total
  };
}
