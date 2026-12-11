import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { loadEnv } from "./config/env.js";

async function bootstrap() {
  const env = loadEnv();

  if (env.MONGODB_URI) {
    await connectDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME);
    console.info(`[medez-api] Connected to MongoDB database "${env.MONGODB_DB_NAME}"`);
  } else {
    console.warn("[medez-api] MONGODB_URI not set; starting in degraded mode without DB connection");
  }

  const app = createApp({
    clientUrl: env.CLIENT_URL,
    nodeEnv: env.NODE_ENV,
    jwtAccessSecret: env.JWT_ACCESS_SECRET,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET,
    jwtAccessExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
    jwtRefreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
    uploadDir: env.UPLOAD_DIR,
    maxCsvFileSizeMb: env.MAX_CSV_FILE_SIZE_MB
  });

  const server = app.listen(env.PORT, () => {
    console.info(`[medez-api] Listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    console.info(`[medez-api] Received ${signal}, shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown startup failure";
  console.error(`[medez-api] Startup failed: ${message}`);
  process.exit(1);
});
