import crypto from "node:crypto";
import dotenv from "dotenv";
import path from "node:path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), "../.env") });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().url().default("http://localhost:5173"),
  DEFAULT_TIMEZONE: z.string().default("Asia/Kolkata"),
  MONGODB_URI: z.string().min(1).optional(),
  MONGODB_DB_NAME: z.string().min(1).default("medez"),
  JWT_ACCESS_SECRET: z.string().min(16).optional(),
  JWT_REFRESH_SECRET: z.string().min(16).optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_CSV_FILE_SIZE_MB: z.coerce.number().positive().default(10)
});

export interface AppConfig {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;
  CLIENT_URL: string;
  DEFAULT_TIMEZONE: string;
  MONGODB_URI?: string;
  MONGODB_DB_NAME: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_EXPIRES_IN: string;
  JWT_REFRESH_EXPIRES_IN: string;
  UPLOAD_DIR: string;
  MAX_CSV_FILE_SIZE_MB: number;
}

export function loadEnv(): AppConfig {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    throw new Error(`Invalid environment configuration: ${JSON.stringify(fieldErrors)}`);
  }

  const data = parsed.data;
  if (data.NODE_ENV === "production" && (!data.JWT_ACCESS_SECRET || !data.JWT_REFRESH_SECRET)) {
    throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required in production");
  }

  const jwtAccessSecret =
    data.JWT_ACCESS_SECRET ?? crypto.randomBytes(32).toString("hex");
  const jwtRefreshSecret =
    data.JWT_REFRESH_SECRET ?? crypto.randomBytes(32).toString("hex");

  if (!data.JWT_ACCESS_SECRET || !data.JWT_REFRESH_SECRET) {
    console.warn(
      "[medez-api] JWT secrets not set in environment; using ephemeral per-process secrets for non-production mode."
    );
  }

  return {
    ...data,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret
  };
}
