import crypto from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { UserRole } from "@medez/shared";
import { AppError } from "./errors.js";

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  clientId: string | null;
  type: "access";
}

export interface RefreshTokenPayload {
  sub: string;
  type: "refresh";
  jti: string;
}

export function signAccessToken(
  payload: Omit<AccessTokenPayload, "type">,
  secret: string,
  expiresIn: string
): string {
  const options: SignOptions = {
    expiresIn: expiresIn as SignOptions["expiresIn"]
  };
  return jwt.sign({ ...payload, type: "access" }, secret, options);
}

export function signRefreshToken(
  userId: string,
  secret: string,
  expiresIn: string
): string {
  const options: SignOptions = {
    expiresIn: expiresIn as SignOptions["expiresIn"]
  };
  const payload: RefreshTokenPayload = {
    sub: userId,
    type: "refresh",
    jti: crypto.randomUUID()
  };
  return jwt.sign(payload, secret, options);
}

export function verifyAccessToken(token: string, secret: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, secret) as Partial<AccessTokenPayload>;
    if (!decoded.sub || !decoded.role || decoded.type !== "access") {
      throw new AppError(401, "INVALID_TOKEN", "Invalid access token payload");
    }
    return {
      sub: decoded.sub,
      role: decoded.role,
      clientId: decoded.clientId ?? null,
      type: "access"
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, "UNAUTHORIZED", "Access token is invalid or expired");
  }
}

export function verifyRefreshToken(token: string, secret: string): RefreshTokenPayload {
  try {
    const decoded = jwt.verify(token, secret) as Partial<RefreshTokenPayload>;
    if (!decoded.sub || decoded.type !== "refresh" || !decoded.jti) {
      throw new AppError(401, "INVALID_TOKEN", "Invalid refresh token payload");
    }
    return {
      sub: decoded.sub,
      type: "refresh",
      jti: decoded.jti
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, "UNAUTHORIZED", "Refresh token is invalid or expired");
  }
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
