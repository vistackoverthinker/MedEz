import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { healthResponseSchema } from "@medez/shared";
import { isDatabaseConnected } from "./config/db.js";
import { createRequireAuth, requireClientScope, requireRole, type UserLookupFn } from "./middleware/auth.js";
import { createAuditRouter } from "./modules/audit/audit.routes.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { createBatchesRouter } from "./modules/batches/batches.routes.js";
import { createClientsRouter } from "./modules/clients/clients.routes.js";
import { createImportsRouter } from "./modules/imports/imports.routes.js";
import { createAdminInvoicesRouter } from "./modules/invoices/invoices.routes.js";
import { createMedicinesRouter } from "./modules/medicines/medicines.routes.js";
import { createMovementsRouter } from "./modules/movements/movements.routes.js";
import { createNotificationsRouter } from "./modules/notifications/notifications.routes.js";
import { createAdminOrdersRouter } from "./modules/orders/orders.routes.js";
import { createPortalRouter } from "./modules/portal/portal.routes.js";
import { createAdminReportsRouter } from "./modules/reports/reports.routes.js";
import { createAdminRequestsRouter } from "./modules/requests/requests.routes.js";
import { createSettingsRouter } from "./modules/settings/settings.routes.js";
import { createSuppliersRouter } from "./modules/suppliers/suppliers.routes.js";
import { createUsersRouter } from "./modules/users/users.routes.js";
import { AppError } from "./utils/errors.js";

export interface AppOptions {
  clientUrl: string;
  nodeEnv: string;
  jwtAccessSecret?: string;
  jwtRefreshSecret?: string;
  jwtAccessExpiresIn?: string;
  jwtRefreshExpiresIn?: string;
  uploadDir?: string;
  maxCsvFileSizeMb?: number;
  userLookup?: UserLookupFn;
}

export function createApp(options: AppOptions) {
  const app = express();
  const isProduction = options.nodeEnv === "production";
  const authConfig = {
    jwtAccessSecret: options.jwtAccessSecret ?? "test-access-secret-not-for-production",
    jwtRefreshSecret: options.jwtRefreshSecret ?? "test-refresh-secret-not-for-production",
    jwtAccessExpiresIn: options.jwtAccessExpiresIn ?? "15m",
    jwtRefreshExpiresIn: options.jwtRefreshExpiresIn ?? "7d"
  };

  const requireAuth = createRequireAuth(authConfig.jwtAccessSecret, options.userLookup);

  app.use(helmet());
  app.use(
    cors({
      origin: options.clientUrl,
      credentials: true
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());

  if (options.nodeEnv !== "test") {
    app.use(morgan("dev"));
  }

  app.get("/api/v1/health", (_req: Request, res: Response) => {
    const dbConnected = isDatabaseConnected();
    const payload = healthResponseSchema.parse({
      status: dbConnected ? "ok" : "degraded",
      service: "medez-api",
      timestamp: new Date().toISOString(),
      database: dbConnected ? "connected" : "disconnected"
    });
    res.status(200).json(payload);
  });

  app.use("/api/v1/auth", createAuthRouter(authConfig, requireAuth, isProduction));

  app.use(
    "/api/v1/admin/settings",
    requireAuth,
    requireRole("distributor_admin"),
    createSettingsRouter()
  );
  app.use(
    "/api/v1/admin/users",
    requireAuth,
    requireRole("distributor_admin"),
    createUsersRouter()
  );
  app.use(
    "/api/v1/admin/audit-logs",
    requireAuth,
    requireRole("distributor_admin"),
    createAuditRouter()
  );
  app.use(
    "/api/v1/admin/suppliers",
    requireAuth,
    requireRole("distributor_admin"),
    createSuppliersRouter()
  );
  app.use(
    "/api/v1/admin/medicines",
    requireAuth,
    requireRole("distributor_admin"),
    createMedicinesRouter()
  );
  app.use(
    "/api/v1/admin/batches",
    requireAuth,
    requireRole("distributor_admin"),
    createBatchesRouter()
  );
  app.use(
    "/api/v1/admin/movements",
    requireAuth,
    requireRole("distributor_admin"),
    createMovementsRouter()
  );
  app.use(
    "/api/v1/admin/imports",
    requireAuth,
    requireRole("distributor_admin"),
    createImportsRouter(options.uploadDir ?? "./uploads", options.maxCsvFileSizeMb ?? 10)
  );
  app.use(
    "/api/v1/admin/clients",
    requireAuth,
    requireRole("distributor_admin"),
    createClientsRouter()
  );
  app.use(
    "/api/v1/admin/orders",
    requireAuth,
    requireRole("distributor_admin"),
    createAdminOrdersRouter()
  );
  app.use(
    "/api/v1/admin/notifications",
    requireAuth,
    requireRole("distributor_admin"),
    createNotificationsRouter("admin")
  );
  app.use(
    "/api/v1/admin/requests",
    requireAuth,
    requireRole("distributor_admin"),
    createAdminRequestsRouter()
  );
  app.use(
    "/api/v1/admin/invoices",
    requireAuth,
    requireRole("distributor_admin"),
    createAdminInvoicesRouter()
  );
  app.use(
    "/api/v1/admin/reports",
    requireAuth,
    requireRole("distributor_admin"),
    createAdminReportsRouter()
  );

  app.use(
    "/api/v1/portal",
    requireAuth,
    requireRole("pharmacy_client"),
    requireClientScope(),
    createPortalRouter()
  );

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Requested endpoint does not exist"
      }
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {})
        }
      });
      return;
    }

    const status =
      err instanceof Error && "statusCode" in err && typeof err.statusCode === "number"
        ? err.statusCode
        : 500;
    const message = err instanceof Error ? err.message : "Internal server error";
    res.status(status).json({
      error: {
        code: status === 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR",
        message
      }
    });
  });

  return app;
}
