import mongoose from "mongoose";
import type { NotificationItem, NotificationQuery, NotificationType, UserRole } from "@medez/shared";
import { NotificationModel, type INotification } from "../../models/Notification.js";
import { AppError } from "../../utils/errors.js";

function toNotificationItem(doc: { _id: unknown } & INotification): NotificationItem {
  return {
    id: String(doc._id),
    title: doc.title,
    message: doc.message,
    type: doc.type,
    entityType: doc.entityType,
    entityId: doc.entityId,
    isRead: doc.isRead,
    createdAt: doc.createdAt.toISOString()
  };
}

export async function createNotificationInSession(params: {
  session?: mongoose.ClientSession;
  recipientRole: UserRole;
  clientId?: string | null;
  title: string;
  message: string;
  type: NotificationType;
  entityType: string;
  entityId: string;
}): Promise<void> {
  const doc = {
    recipientRole: params.recipientRole,
    clientId: params.clientId ? new mongoose.Types.ObjectId(params.clientId) : null,
    userId: null,
    title: params.title,
    message: params.message,
    type: params.type,
    entityType: params.entityType,
    entityId: params.entityId,
    isRead: false
  };

  if (params.session) {
    await NotificationModel.create([doc], { session: params.session });
  } else {
    await NotificationModel.create(doc);
  }
}

export async function listNotifications(
  role: UserRole,
  clientId: string | null,
  query: NotificationQuery
): Promise<{ items: NotificationItem[]; unreadCount: number }> {
  const baseFilter: Record<string, unknown> = {
    recipientRole: role,
    clientId: role === "pharmacy_client" && clientId ? new mongoose.Types.ObjectId(clientId) : null
  };

  const listFilter = query.unreadOnly ? { ...baseFilter, isRead: false } : baseFilter;

  const [docs, unreadCount] = await Promise.all([
    NotificationModel.find(listFilter).sort({ createdAt: -1 }).limit(query.limit).lean(),
    NotificationModel.countDocuments({ ...baseFilter, isRead: false })
  ]);

  return {
    items: docs.map(toNotificationItem),
    unreadCount
  };
}

export async function markNotificationRead(
  notificationId: string,
  role: UserRole,
  clientId: string | null
): Promise<NotificationItem> {
  if (!mongoose.isValidObjectId(notificationId)) {
    throw new AppError(400, "INVALID_NOTIFICATION_ID", "Invalid notification ID");
  }

  const filter: Record<string, unknown> = {
    _id: new mongoose.Types.ObjectId(notificationId),
    recipientRole: role,
    clientId: role === "pharmacy_client" && clientId ? new mongoose.Types.ObjectId(clientId) : null
  };

  const updated = await NotificationModel.findOneAndUpdate(
    filter,
    { $set: { isRead: true } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new AppError(404, "NOTIFICATION_NOT_FOUND", "Notification not found");
  }

  return toNotificationItem(updated);
}
