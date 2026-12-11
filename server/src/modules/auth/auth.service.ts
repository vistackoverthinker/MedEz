import type { AuthUser, ChangePasswordInput, LoginInput } from "@medez/shared";
import { ClientModel } from "../../models/Client.js";
import { UserModel, type IUser } from "../../models/User.js";
import { AppError } from "../../utils/errors.js";
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/jwt.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";
import { recordAuditLog } from "../audit/audit.service.js";

export interface AuthRuntimeConfig {
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshExpiresIn: string;
}

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

function toAuthUser(doc: { _id: unknown } & Pick<IUser, "email" | "name" | "phone" | "role" | "clientId" | "isActive">): AuthUser {
  return {
    id: String(doc._id),
    email: doc.email,
    name: doc.name,
    phone: doc.phone,
    role: doc.role,
    clientId: doc.clientId ? String(doc.clientId) : null,
    isActive: doc.isActive
  };
}

export async function loginWithEmail(
  input: LoginInput,
  config: AuthRuntimeConfig,
  meta: RequestMeta
): Promise<{ accessToken: string; refreshToken: string; user: AuthUser }> {
  const user = await UserModel.findOne({ email: input.email }).select("+passwordHash");

  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    await recordAuditLog({
      actorUserId: String(user._id),
      actorRole: user.role,
      actorEmail: user.email,
      action: "AUTH_LOGIN_FAILED",
      entityType: "user",
      entityId: String(user._id),
      clientId: user.clientId ? String(user.clientId) : null,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent
    });
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  if (!user.isActive) {
    throw new AppError(403, "ACCOUNT_INACTIVE", "Account is deactivated. Contact distributor admin.");
  }

  if (user.role === "pharmacy_client") {
    if (!user.clientId) {
      throw new AppError(403, "CLIENT_UNBOUND", "Pharmacy account is not linked to a client profile.");
    }
    const client = await ClientModel.findById(user.clientId).select("isActive").lean();
    if (!client || !client.isActive) {
      throw new AppError(403, "CLIENT_INACTIVE", "Pharmacy client account is deactivated.");
    }
  }

  const clientId = user.clientId ? String(user.clientId) : null;
  const accessToken = signAccessToken(
    { sub: String(user._id), role: user.role, clientId },
    config.jwtAccessSecret,
    config.jwtAccessExpiresIn
  );
  const refreshToken = signRefreshToken(
    String(user._id),
    config.jwtRefreshSecret,
    config.jwtRefreshExpiresIn
  );

  user.refreshTokenHash = hashToken(refreshToken);
  user.lastLoginAt = new Date();
  await user.save();

  await recordAuditLog({
    actorUserId: String(user._id),
    actorRole: user.role,
    actorEmail: user.email,
    action: "AUTH_LOGIN_SUCCESS",
    entityType: "user",
    entityId: String(user._id),
    clientId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  return {
    accessToken,
    refreshToken,
    user: toAuthUser(user)
  };
}

export async function refreshAuthTokens(
  refreshToken: string,
  config: AuthRuntimeConfig
): Promise<{ accessToken: string; refreshToken: string; user: AuthUser }> {
  const payload = verifyRefreshToken(refreshToken, config.jwtRefreshSecret);
  const user = await UserModel.findById(payload.sub).select("+refreshTokenHash");

  if (!user || !user.isActive || !user.refreshTokenHash) {
    throw new AppError(401, "UNAUTHORIZED", "Refresh session is invalid");
  }

  if (user.role === "pharmacy_client") {
    if (!user.clientId) {
      throw new AppError(401, "UNAUTHORIZED", "Pharmacy account has no linked client");
    }
    const client = await ClientModel.findById(user.clientId).select("isActive").lean();
    if (!client || !client.isActive) {
      throw new AppError(403, "CLIENT_INACTIVE", "Pharmacy client account is deactivated.");
    }
  }

  if (user.refreshTokenHash !== hashToken(refreshToken)) {
    user.refreshTokenHash = null;
    await user.save();
    throw new AppError(401, "TOKEN_REUSE_DETECTED", "Refresh token is no longer valid");
  }

  const clientId = user.clientId ? String(user.clientId) : null;
  const newAccessToken = signAccessToken(
    { sub: String(user._id), role: user.role, clientId },
    config.jwtAccessSecret,
    config.jwtAccessExpiresIn
  );
  const newRefreshToken = signRefreshToken(
    String(user._id),
    config.jwtRefreshSecret,
    config.jwtRefreshExpiresIn
  );

  user.refreshTokenHash = hashToken(newRefreshToken);
  await user.save();

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    user: toAuthUser(user)
  };
}

export async function logoutSession(
  refreshToken: string | undefined,
  config: AuthRuntimeConfig,
  meta: RequestMeta
): Promise<void> {
  if (!refreshToken) {
    return;
  }

  try {
    const payload = verifyRefreshToken(refreshToken, config.jwtRefreshSecret);
    const user = await UserModel.findById(payload.sub);
    if (user) {
      user.refreshTokenHash = null;
      await user.save();
      await recordAuditLog({
        actorUserId: String(user._id),
        actorRole: user.role,
        actorEmail: user.email,
        action: "AUTH_LOGOUT",
        entityType: "user",
        entityId: String(user._id),
        clientId: user.clientId ? String(user.clientId) : null,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent
      });
    }
  } catch {
    // Clearing invalid/expired cookies should still succeed idempotently
  }
}

export async function changeUserPassword(
  userId: string,
  input: ChangePasswordInput,
  meta: RequestMeta
): Promise<void> {
  const user = await UserModel.findById(userId).select("+passwordHash");
  if (!user || !user.isActive) {
    throw new AppError(404, "USER_NOT_FOUND", "Active user account not found");
  }

  const valid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError(400, "INVALID_CURRENT_PASSWORD", "Current password is incorrect");
  }

  user.passwordHash = await hashPassword(input.newPassword);
  user.refreshTokenHash = null;
  await user.save();

  await recordAuditLog({
    actorUserId: String(user._id),
    actorRole: user.role,
    actorEmail: user.email,
    action: "AUTH_PASSWORD_CHANGED",
    entityType: "user",
    entityId: String(user._id),
    clientId: user.clientId ? String(user.clientId) : null,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });
}
