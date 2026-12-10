import mongoose, { type Document, type Model, Schema } from "mongoose";
import { USER_ROLES, type UserRole } from "@medez/shared";

export interface IAuditLog {
  actorUserId: mongoose.Types.ObjectId | null;
  actorRole: UserRole | "system";
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  clientId: mongoose.Types.ObjectId | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export type AuditLogDocument = IAuditLog & Document;

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    actorRole: {
      type: String,
      enum: [...USER_ROLES, "system"],
      required: true
    },
    actorEmail: {
      type: String,
      trim: true,
      lowercase: true
    },
    action: {
      type: String,
      required: true,
      trim: true
    },
    entityType: {
      type: String,
      required: true,
      trim: true
    },
    entityId: {
      type: String,
      trim: true
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: "Client",
      default: null
    },
    metadata: {
      type: Schema.Types.Mixed
    },
    ipAddress: {
      type: String,
      trim: true
    },
    userAgent: {
      type: String,
      trim: true
    }
  },
  {
    collection: "audit_logs",
    timestamps: { createdAt: true, updatedAt: false }
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorUserId: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });
auditLogSchema.index({ clientId: 1, createdAt: -1 });

export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog ?? mongoose.model<IAuditLog>("AuditLog", auditLogSchema);
