import { z } from "zod";
import { USER_ROLES } from "../constants/domain.js";

export const auditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  action: z.string().trim().optional(),
  entityType: z.string().trim().optional()
});

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export const auditLogItemSchema = z.object({
  id: z.string(),
  actorUserId: z.string().nullable().optional(),
  actorRole: z.enum([...USER_ROLES, "system"]),
  actorEmail: z.string().optional(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string().optional(),
  clientId: z.string().nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
  ipAddress: z.string().optional(),
  createdAt: z.string()
});

export type AuditLogItem = z.infer<typeof auditLogItemSchema>;
