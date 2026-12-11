import mongoose from "mongoose";
import type { CreateUserInput, UpdateUserStatusInput, UserListItem } from "@medez/shared";
import { ClientModel } from "../../models/Client.js";
import { UserModel, type IUser } from "../../models/User.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { hashPassword } from "../../utils/password.js";
import { recordAuditLog } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";

function toUserListItem(
  doc: { _id: unknown } & Pick<IUser, "email" | "name" | "phone" | "role" | "clientId" | "isActive" | "lastLoginAt" | "createdAt">
): UserListItem {
  return {
    id: String(doc._id),
    email: doc.email,
    name: doc.name,
    phone: doc.phone,
    role: doc.role,
    clientId: doc.clientId ? String(doc.clientId) : null,
    isActive: doc.isActive,
    lastLoginAt: doc.lastLoginAt ? doc.lastLoginAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString()
  };
}

export async function listUsers(): Promise<UserListItem[]> {
  const docs = await UserModel.find()
    .select("email name phone role clientId isActive lastLoginAt createdAt")
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(toUserListItem);
}

export async function createUserAccount(
  input: CreateUserInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<UserListItem> {
  const existing = await UserModel.findOne({ email: input.email }).select("_id").lean();
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "A user with this email already exists");
  }

  let clientObjectId: mongoose.Types.ObjectId | null = null;
  if (input.role === "pharmacy_client") {
    if (!input.clientId || !mongoose.isValidObjectId(input.clientId)) {
      throw new AppError(400, "INVALID_CLIENT_ID", "A valid clientId is required for pharmacy client users");
    }
    const client = await ClientModel.findById(input.clientId).select("_id").lean();
    if (!client) {
      throw new AppError(404, "CLIENT_NOT_FOUND", "Linked pharmacy client does not exist");
    }
    clientObjectId = client._id;
  }

  const passwordHash = await hashPassword(input.password);
  const created = await UserModel.create({
    email: input.email,
    passwordHash,
    name: input.name,
    phone: input.phone || undefined,
    role: input.role,
    clientId: clientObjectId,
    isActive: true
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: "USER_CREATED",
    entityType: "user",
    entityId: String(created._id),
    clientId: clientObjectId ? String(clientObjectId) : null,
    metadata: { role: created.role, email: created.email },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return toUserListItem(created);
}

export async function updateUserStatus(
  targetUserId: string,
  input: UpdateUserStatusInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<UserListItem> {
  if (!mongoose.isValidObjectId(targetUserId)) {
    throw new AppError(400, "INVALID_USER_ID", "Invalid user ID");
  }

  if (targetUserId === actor.id && !input.isActive) {
    throw new AppError(400, "CANNOT_DEACTIVATE_SELF", "You cannot deactivate your own active session");
  }

  const user = await UserModel.findById(targetUserId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }

  user.isActive = input.isActive;
  if (!input.isActive) {
    user.refreshTokenHash = null;
  }
  await user.save();

  await recordAuditLog({
    actorUserId: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    action: input.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
    entityType: "user",
    entityId: String(user._id),
    clientId: user.clientId ? String(user.clientId) : null,
    metadata: { email: user.email, isActive: user.isActive },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return toUserListItem(user);
}
