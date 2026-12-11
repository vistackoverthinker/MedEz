import request from "supertest";
import { describe, expect, it } from "vitest";
import { createMedicineRequestSchema, respondMedicineRequestSchema } from "@medez/shared";
import { createApp } from "../app.js";
import type { UserLookupFn } from "../middleware/auth.js";
import { signAccessToken } from "../utils/jwt.js";

const TEST_ACCESS_SECRET = "test-access-secret-key-32-chars-min";

const mockUserLookup: UserLookupFn = async (userId) => {
  if (userId === "admin-1") {
    return {
      id: "admin-1",
      email: "admin@medez.local",
      name: "Admin",
      role: "distributor_admin",
      clientId: null,
      isActive: true
    };
  }
  if (userId === "client-1") {
    return {
      id: "client-1",
      email: "apollo@pharmacy.in",
      name: "Apollo Pharmacy",
      role: "pharmacy_client",
      clientId: "65f000000000000000000001",
      isActive: true
    };
  }
  return null;
};

describe("Phase 7 unavailable medicine requests", () => {
  it("validates medicine request creation and distributor response schemas", () => {
    expect(
      createMedicineRequestSchema.safeParse({
        requestedMedicineName: "Augmentin 625 Duo",
        requestedQuantity: 25,
        urgency: "urgent"
      }).success
    ).toBe(true);

    expect(
      createMedicineRequestSchema.safeParse({
        requestedMedicineName: "A",
        requestedQuantity: 0
      }).success
    ).toBe(false);

    expect(
      respondMedicineRequestSchema.safeParse({
        status: "available",
        distributorResponse: "Stock arriving Friday",
        quotedUnitPrice: 142.5
      }).success
    ).toBe(true);

    expect(
      respondMedicineRequestSchema.safeParse({
        status: "sourcing",
        distributorResponse: "x"
      }).success
    ).toBe(false);
  });

  it("enforces RBAC and client isolation on medicine request routes", async () => {
    const app = createApp({
      clientUrl: "http://localhost:5173",
      nodeEnv: "test",
      jwtAccessSecret: TEST_ACCESS_SECRET,
      userLookup: mockUserLookup
    });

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

    expect(
      (await request(app).get("/api/v1/admin/requests").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);

    expect(
      (await request(app).get("/api/v1/portal/requests").set("Authorization", `Bearer ${adminToken}`)).status
    ).toBe(403);

    const crossClient = await request(app)
      .get("/api/v1/portal/requests?clientId=65f000000000000000000099")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(crossClient.status).toBe(403);
    expect(crossClient.body.error.code).toBe("CLIENT_ISOLATION_VIOLATION");
  });
});
