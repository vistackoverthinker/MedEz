import mongoose, { type Document, type Model, Schema } from "mongoose";
import { NOTIFICATION_TYPES, USER_ROLES, type NotificationType, type UserRole } from "@medez/shared";

export interface INotification {
  recipientRole: UserRole;
  clientId: mongoose.Types.ObjectId | null;
  userId: mongoose.Types.ObjectId | null;
  title: string;
  message: string;
  type: NotificationType;
  entityType: string;
  entityId: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type NotificationDocument = INotification & Document;

const notificationSchema = new Schema<INotification>(
  {
    recipientRole: { type: String, enum: USER_ROLES, required: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", default: null },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    entityType: { type: String, required: true, trim: true },
    entityId: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false }
  },
  {
    collection: "notifications",
    timestamps: true
  }
);

notificationSchema.index({ recipientRole: 1, clientId: 1, isRead: 1, createdAt: -1 });

export const NotificationModel: Model<INotification> =
  mongoose.models.Notification ??
  mongoose.model<INotification>("Notification", notificationSchema);
