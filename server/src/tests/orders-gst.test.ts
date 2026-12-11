import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  calculateGstBreakdown,
  reviewOrderSchema,
  submitOrderSchema
} from "@medez/shared";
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

describe("GST calculation engine and order validation", () => {
  it("computes CGST + SGST for intra-state Gujarat transactions and handles odd paise cleanly", () => {
    const res = calculateGstBreakdown({
      taxableAmount: 100.05,
      gstRate: 5,
      supplierStateCode: "24",
      buyerStateCode: "24"
    });

    expect(res.isIntraState).toBe(true);
    expect(res.cgstRate).toBe(2.5);
    expect(res.sgstRate).toBe(2.5);
    expect(res.igstRate).toBe(0);
    expect(res.igstAmount).toBe(0);
    expect(res.cgstAmount + res.sgstAmount).toBeCloseTo(res.totalTaxAmount, 2);
    expect(res.totalAmount).toBeCloseTo(100.05 + res.totalTaxAmount, 2);
  });

  it("computes IGST for inter-state transactions and 0% for exempt medicines", () => {
    const interState = calculateGstBreakdown({
      taxableAmount: 1000,
      gstRate: 12,
      supplierStateCode: "24",
      buyerStateCode: "27"
    });

    expect(interState.isIntraState).toBe(false);
    expect(interState.cgstAmount).toBe(0);
    expect(interState.sgstAmount).toBe(0);
    expect(interState.igstRate).toBe(12);
    expect(interState.igstAmount).toBe(120);
    expect(interState.totalAmount).toBe(1120);

    const zeroRated = calculateGstBreakdown({
      taxableAmount: 500,
      gstRate: 0,
      supplierStateCode: "24",
      buyerStateCode: "24"
    });
    expect(zeroRated.totalTaxAmount).toBe(0);
    expect(zeroRated.totalAmount).toBe(500);
  });

  it("validates order submission and rejection reason constraints", () => {
    expect(submitOrderSchema.safeParse({ items: [] }).success).toBe(false);
    expect(
      submitOrderSchema.safeParse({
        items: [{ medicineId: "65f000000000000000000010", quantity: 0 }]
      }).success
    ).toBe(false);

    expect(
      reviewOrderSchema.safeParse({
        action: "reject",
        distributorNotes: "no"
      }).success
    ).toBe(false);
  });
});

describe("Phase 6 portal & admin order RBAC + client isolation", () => {
  it("enforces strict separation between distributor order endpoints and client portal", async () => {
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
      (await request(app).get("/api/v1/admin/orders").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/admin/notifications").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);

    expect(
      (await request(app).get("/api/v1/portal/catalogue").set("Authorization", `Bearer ${adminToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/portal/orders").set("Authorization", `Bearer ${adminToken}`)).status
    ).toBe(403);

    const crossClientCatalogue = await request(app)
      .get("/api/v1/portal/catalogue?clientId=65f000000000000000000099")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(crossClientCatalogue.status).toBe(403);
    expect(crossClientCatalogue.body.error.code).toBe("CLIENT_ISOLATION_VIOLATION");
  });
});
