import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { healthResponseSchema } from "@medez/shared";
import { isDatabaseConnected } from "./config/db.js";

export interface AppOptions {
  clientUrl: string;
  nodeEnv: string;
}

export function createApp(options: AppOptions) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: options.clientUrl,
      credentials: true
    })
  );
  app.use(express.json({ limit: "2mb" }));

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

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Requested endpoint does not exist"
      }
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = err instanceof Error && "statusCode" in err && typeof err.statusCode === "number"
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
