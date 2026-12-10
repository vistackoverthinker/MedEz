import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { GUJARAT_STATE_CODE } from "@medez/shared";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { AuditLogModel } from "../models/AuditLog.js";
import { CompanySettingsModel } from "../models/CompanySettings.js";
import { UserModel } from "../models/User.js";
import { hashPassword } from "../utils/password.js";

const DEFAULT_ATLAS_CREDENTIALS_PATH = "/Users/vishvapatel/Downloads/atlas-credentials.env";

async function runSeed() {
  dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

  if (!process.env.MONGODB_URI) {
    const credPath = process.env.ATLAS_CREDENTIALS_PATH ?? DEFAULT_ATLAS_CREDENTIALS_PATH;
    if (fs.existsSync(credPath)) {
      dotenv.config({ path: credPath });
    }
  }

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME ?? "medez";
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const adminName = process.env.SEED_ADMIN_NAME?.trim() || "MedEz Distributor Admin";

  if (!uri) {
    throw new Error("MONGODB_URI is required to run seed.");
  }
  if (!adminEmail || !adminPassword || adminPassword.length < 8) {
    throw new Error(
      "SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 8 chars) must be provided via environment variables."
    );
  }

  await connectDatabase(uri, dbName);

  try {
    const existingSettings = await CompanySettingsModel.findOne({ singletonKey: "primary" });
    if (!existingSettings) {
      await CompanySettingsModel.create({
        singletonKey: "primary",
        companyName: "MedEz Pharma Distributors",
        legalName: "MedEz Pharma Distributors Pvt. Ltd.",
        addressLine1: "Plot 12, GIDC Pharma Zone",
        city: "Ahmedabad",
        state: "Gujarat",
        stateCode: GUJARAT_STATE_CODE,
        pincode: "380015",
        phone: "+91 79 4000 0000",
        email: adminEmail,
        invoicePrefix: "MEZ",
        creditNotePrefix: "MEZ-CN",
        defaultLowStockThreshold: 20,
        nearExpiryDays: 90,
        termsAndConditions: "Goods once sold will not be taken back unless damaged or expired on delivery."
      });
      console.info("[seed] Created default company_settings for Gujarat.");
    } else {
      console.info("[seed] company_settings already exists; skipping.");
    }

    const existingAdmin = await UserModel.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const passwordHash = await hashPassword(adminPassword);
      const admin = await UserModel.create({
        email: adminEmail,
        passwordHash,
        name: adminName,
        role: "distributor_admin",
        clientId: null,
        isActive: true
      });
      await AuditLogModel.create({
        actorUserId: admin._id,
        actorRole: "system",
        actorEmail: adminEmail,
        action: "SEED_ADMIN_CREATED",
        entityType: "user",
        entityId: String(admin._id),
        clientId: null
      });
      console.info(`[seed] Created initial distributor_admin (${adminEmail}).`);
    } else {
      console.info(`[seed] User ${adminEmail} already exists; skipping.`);
    }
  } finally {
    await disconnectDatabase();
  }
}

runSeed().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Seed script failed";
  console.error(`[seed] Error: ${message}`);
  process.exit(1);
});
