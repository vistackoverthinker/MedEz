import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "@medez/shared";
import { ClientModel } from "../models/Client.js";
import { UserModel } from "../models/User.js";
import type { AuthenticatedUser } from "../types/express.d.ts";
import { AppError } from "../utils/errors.js";
import { verifyAccessToken } from "../utils/jwt.js";

export type UserLookupFn = (userId: string) => Promise<(AuthenticatedUser & { isActive: boolean }) | null>;

const defaultUserLookup: UserLookupFn = async (userId: string) => {
  const user = await UserModel.findById(userId)
    .select("email name phone role clientId isActive")
    .lean();
  if (!user) {
    return null;
  }

  let effectiveActive = user.isActive;
  if (effectiveActive && user.role === "pharmacy_client") {
    if (!user.clientId) {
      effectiveActive = false;
    } else {
      const client = await ClientModel.findById(user.clientId).select("isActive").lean();
      if (!client || !client.isActive) {
        effectiveActive = false;
      }
    }
  }

  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    phone: user.phone,
    role: user.role,
    clientId: user.clientId ? String(user.clientId) : null,
    isActive: effectiveActive
  };
};

export function createRequireAuth(jwtAccessSecret: string, lookupUser: UserLookupFn = defaultUserLookup) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return next(new AppError(401, "UNAUTHORIZED", "Authentication token is required"));
    }

    const token = header.slice("Bearer ".length).trim();
    if (!token) {
      return next(new AppError(401, "UNAUTHORIZED", "Authentication token is required"));
    }

    const payload = verifyAccessToken(token, jwtAccessSecret);
    const activeUser = await lookupUser(payload.sub);

    if (!activeUser || !activeUser.isActive) {
      return next(new AppError(401, "ACCOUNT_INACTIVE", "User account is inactive or no longer exists"));
    }

    req.user = {
      id: activeUser.id,
      email: activeUser.email,
      name: activeUser.name,
      phone: activeUser.phone,
      role: activeUser.role,
      clientId: activeUser.clientId
    };

    return next();
  };
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, "FORBIDDEN", "You do not have permission to access this resource"));
    }
    return next();
  };
}

/**
 * Enforces strict tenant/client isolation for pharmacy_client requests.
 * Rejects any attempt to pass a conflicting clientId in params, query, or body.
 */
export function requireClientScope() {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
    }

    if (req.user.role !== "pharmacy_client") {
      return next(new AppError(403, "FORBIDDEN", "Client portal access requires a pharmacy client account"));
    }

    if (!req.user.clientId) {
      return next(new AppError(403, "CLIENT_UNBOUND", "Pharmacy account is not linked to an active client profile"));
    }

    const candidateIds = [
      typeof req.params?.clientId === "string" ? req.params.clientId : undefined,
      typeof req.query?.clientId === "string" ? req.query.clientId : undefined,
      req.body && typeof req.body === "object" && typeof (req.body as Record<string, unknown>).clientId === "string"
        ? ((req.body as Record<string, unknown>).clientId as string)
        : undefined
    ].filter((v): v is string => Boolean(v));

    for (const candidate of candidateIds) {
      if (candidate !== req.user.clientId) {
        return next(new AppError(403, "CLIENT_ISOLATION_VIOLATION", "Cross-client access is forbidden"));
      }
    }

    req.clientScopeId = req.user.clientId;
    return next();
  };
}
