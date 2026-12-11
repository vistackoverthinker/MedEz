import { z } from "zod";

export const NOTIFICATION_TYPES = [
  "order_submitted",
  "order_confirmed",
  "order_dispatched",
  "order_delivered",
  "order_rejected",
  "order_cancelled",
  "medicine_request"
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const notificationQuerySchema = z.object({
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export type NotificationQuery = z.infer<typeof notificationQuerySchema>;

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  entityType: string;
  entityId: string;
  isRead: boolean;
  createdAt: string;
}
