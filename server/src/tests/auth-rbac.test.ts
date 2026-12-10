import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  companySettingsInputSchema,
  createUserSchema
} from "@medez/shared";
import { createApp } from "../app.js";
import type { UserLookupFn } from "../middleware/auth.js";
import { hashToken, signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from "../utils/jwt.js";
import { hashPassword, verifyPassword } from "../utils/password.js";

const TEST_ACCESS_SECRET = "test-access-secret-key-32-chars-min";
const TEST_REFRESH_SECRET = "test-refresh-secret-key-32-chars-min";

const fakeUsers: Record<
  string,
  {
    id: string;
    email: string;
    name: string;
    role: "distributor_admin" | "pharmacy_client";
    clientId: string | null;
    isActive: boolean;
  }
> = {
  "admin-1": {
    id: "admin-1",
    email: "admin@medez.local",
    name: "Distributor Admin",
    role: "distributor_admin",
    clientId: null,
    isActive: true
  },
  "client-1": {
    id: "client-1",
    email: "apollo@pharmacy.in",
    name: "Apollo Pharmacy",
    role: "pharmacy_client",
    clientId: "65f000000000000000000001",
    isActive: true
  },
  "inactive-1": {
    id: "inactive-1",
    email: "suspended@pharmacy.in",
    name: "Suspended Pharmacy",
    role: "pharmacy_client",
    clientId: "65f000000000000000000002",
    isActive: false
  }
};

const mockUserLookup: UserLookupFn = async (userId) => {
  return fakeUsers[userId] ?? null;
};

function buildTestApp() {
  return createApp({
    clientUrl: "http://localhost:5173",
    nodeEnv: "test",
    jwtAccessSecret: TEST_ACCESS_SECRET,
    jwtRefreshSecret: TEST_REFRESH_SECRET,
    userLookup: mockUserLookup
  });
}

describe("Phase 2 security utilities and shared validation", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("MedEz@2026!");
    expect(hash).not.toBe("MedEz@2026!");
    expect(await verifyPassword("MedEz@2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies access and refresh JWT tokens", () => {
    const access = signAccessToken(
      { sub: "admin-1", role: "distributor_admin", clientId: null },
      TEST_ACCESS_SECRET,
      "15m"
    );
    const decodedAccess = verifyAccessToken(access, TEST_ACCESS_SECRET);
    expect(decodedAccess.sub).toBe("admin-1");
    expect(decodedAccess.role).toBe("distributor_admin");

    const refresh = signRefreshToken("admin-1", TEST_REFRESH_SECRET, "7d");
    const decodedRefresh = verifyRefreshToken(refresh, TEST_REFRESH_SECRET);
    expect(decodedRefresh.sub).toBe("admin-1");
    expect(hashToken(refresh)).toHaveLength(64);
  });

  it("validates role/clientId constraints in createUserSchema and GSTIN in companySettingsInputSchema", () => {
    const missingClient = createUserSchema.safeParse({
      email: "shop@rx.in",
      password: "Password123",
      name: "Rx Store",
      role: "pharmacy_client"
    });
    expect(missingClient.success).toBe(false);

    const adminWithClient = createUserSchema.safeParse({
      email: "admin2@medez.in",
      password: "Password123",
      name: "Admin Two",
      role: "distributor_admin",
      clientId: "65f000000000000000000001"
    });
    expect(adminWithClient.success).toBe(false);

    const samePassword = changePasswordSchema.safeParse({
      currentPassword: "Password123",
      newPassword: "Password123"
    });
    expect(samePassword.success).toBe(false);

    const validSettings = companySettingsInputSchema.safeParse({
      companyName: "MedEz Distributors",
      legalName: "MedEz Pharma Pvt Ltd",
      gstin: "24ABCDE1234F1Z5",
      addressLine1: "GIDC Estate",
      city: "Ahmedabad",
      state: "Gujarat",
      stateCode: "24",
      pincode: "380015",
      phone: "9876543210",
      email: "billing@medez.in"
    });
    expect(validSettings.success).toBe(true);
  });
});

describe("Phase 2 RBAC, isolation, and auth boundaries", () => {
  it("does not expose a public registration route", async () => {
    const app = buildTestApp();
    const res = await request(app).post("/api/v1/auth/register").send({
      email: "attacker@example.com",
      password: "Password123",
      role: "distributor_admin"
    });
    expect(res.status).toBe(404);
  });

  it("rejects invalid login payloads with 400 VALIDATION_ERROR", async () => {
    const app = buildTestApp();
    const res = await request(app).post("/api/v1/auth/login").send({
      email: "not-an-email",
      password: "123"
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("blocks unauthenticated access to protected endpoints", async () => {
    const app = buildTestApp();
    expect((await request(app).get("/api/v1/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/v1/admin/settings")).status).toBe(401);
    expect((await request(app).get("/api/v1/admin/users")).status).toBe(401);
    expect((await request(app).get("/api/v1/admin/audit-logs")).status).toBe(401);
    expect((await request(app).get("/api/v1/portal/overview")).status).toBe(401);
  });

  it("enforces strict RBAC between distributor_admin and pharmacy_client", async () => {
    const app = buildTestApp();
    const clientToken = signAccessToken(
      {
        sub: "client-1",
        role: "pharmacy_client",
        clientId: "65f000000000000000000001"
      },
      TEST_ACCESS_SECRET,
      "15m"
    );
    const adminToken = signAccessToken(
      { sub: "admin-1", role: "distributor_admin", clientId: null },
      TEST_ACCESS_SECRET,
      "15m"
    );

    const clientOnAdminSettings = await request(app)
      .get("/api/v1/admin/settings")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(clientOnAdminSettings.status).toBe(403);

    const clientOnAdminUsers = await request(app)
      .get("/api/v1/admin/users")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(clientOnAdminUsers.status).toBe(403);

    const clientOnAdminAudits = await request(app)
      .get("/api/v1/admin/audit-logs")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(clientOnAdminAudits.status).toBe(403);

    const adminOnPortal = await request(app)
      .get("/api/v1/portal/overview")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminOnPortal.status).toBe(403);
  });

  it("blocks cross-client query overrides and inactive accounts", async () => {
    const app = buildTestApp();
    const clientToken = signAccessToken(
      {
        sub: "client-1",
        role: "pharmacy_client",
        clientId: "65f000000000000000000001"
      },
      TEST_ACCESS_SECRET,
      "15m"
    );

    const crossClientRes = await request(app)
      .get("/api/v1/portal/overview?clientId=65f000000000000000000099")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(crossClientRes.status).toBe(403);
    expect(crossClientRes.body.error.code).toBe("CLIENT_ISOLATION_VIOLATION");

    const inactiveToken = signAccessToken(
      {
        sub: "inactive-1",
        role: "pharmacy_client",
        clientId: "65f000000000000000000002"
      },
      TEST_ACCESS_SECRET,
      "15m"
    );
    const inactiveRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${inactiveToken}`);
    expect(inactiveRes.status).toBe(401);
    expect(inactiveRes.body.error.code).toBe("ACCOUNT_INACTIVE");

    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe("apollo@pharmacy.in");
  });
});
