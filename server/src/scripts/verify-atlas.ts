import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { connectDatabase, disconnectDatabase, pingDatabase } from "../config/db.js";

const DEFAULT_ATLAS_CREDENTIALS_PATH = "/Users/vishvapatel/Downloads/atlas-credentials.env";

async function verifyAtlasConnection() {
  dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

  if (!process.env.MONGODB_URI) {
    const credPath = process.env.ATLAS_CREDENTIALS_PATH ?? DEFAULT_ATLAS_CREDENTIALS_PATH;
    if (fs.existsSync(credPath)) {
      dotenv.config({ path: credPath });
    }
  }

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME ?? "medez";

  if (!uri) {
    throw new Error("MONGODB_URI is not set and atlas-credentials.env was not found.");
  }

  await connectDatabase(uri, dbName);
  const ok = await pingDatabase();
  await disconnectDatabase();

  if (!ok) {
    throw new Error("MongoDB Atlas ping did not return ok: 1");
  }

  console.info(JSON.stringify({ status: "ok", ping: 1, dbName }));
}

verifyAtlasConnection().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Atlas verification failed";
  console.error(JSON.stringify({ status: "error", message }));
  process.exit(1);
});
