import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  clientPricingInputSchema,
  createClientWithUserSchema,
  resolveEffectiveUnitPrice
} from "@medez/shared";
import { createApp } from "../app.js";
import type { UserLookupFn } from "../middleware/auth.js";
import { signAccessToken } from "../utils/jwt.js";

const TEST_ACCESS_SECRET = "test-access-secret-key-32-chars-min";

const mockUserLookup: UserLookupFn = async (userId) => {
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

describe("Client pricing resolution and validation", () => {
  it("resolves active client-specific price override or falls back to defaultSalePrice", () => {
    expect(
      resolveEffectiveUnitPrice({
        defaultSalePrice: 100,
        override: { customPrice: 84.5, isActive: true }
      })
    ).toEqual({
      unitPrice: 84.5,
      isCustomPrice: true,
      baseSalePrice: 100
    });

    expect(
      resolveEffectiveUnitPrice({
        defaultSalePrice: 100,
        override: { customPrice: 84.5, isActive: false }
      })
    ).toEqual({
      unitPrice: 100,
      isCustomPrice: false,
      baseSalePrice: 100
    });

    expect(resolveEffectiveUnitPrice({ defaultSalePrice: 92.25 })).toEqual({
      unitPrice: 92.25,
      isCustomPrice: false,
      baseSalePrice: 92.25
    });
  });

  it("validates pharmacy client onboarding and pricing inputs", () => {
    const badGstin = createClientWithUserSchema.safeParse({
      clientCode: "PH-01",
      pharmacyName: "Shreeji Medicals",
      ownerName: "Rajesh Patel",
      phone: "9898012345",
      email: "shreeji@rx.in",
      gstin: "INVALID",
      drugLicenseNumber: "GJ-AMD-20B-1122",
      addressLine1: "CG Road",
      city: "Ahmedabad",
      state: "Gujarat",
      stateCode: "24",
      pincode: "380009"
    });
    expect(badGstin.success).toBe(false);

    const validClient = createClientWithUserSchema.safeParse({
      clientCode: "PH-01",
      pharmacyName: "Shreeji Medicals",
      ownerName: "Rajesh Patel",
      phone: "9898012345",
      email: "shreeji@rx.in",
      gstin: "24ABCDE1234F1Z5",
      drugLicenseNumber: "GJ-AMD-20B-1122",
      addressLine1: "CG Road",
      city: "Ahmedabad",
      state: "Gujarat",
      stateCode: "24",
      pincode: "380009",
      initialUser: {
        name: "Rajesh Patel",
        email: "rajesh@shreeji.in",
        password: "Password123"
      }
    });
    expect(validClient.success).toBe(true);

    const negativePrice = clientPricingInputSchema.safeParse({
      medicineId: "65f000000000000000000010",
      customPrice: -5
    });
    expect(negativePrice.success).toBe(false);
  });

  it("blocks pharmacy clients from distributor client-management endpoints", async () => {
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

    const res = await request(app)
      .get("/api/v1/admin/clients")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(res.status).toBe(403);

    const pricingRes = await request(app)
      .put("/api/v1/admin/clients/65f000000000000000000001/pricing")
      .set("Authorization", `Bearer ${clientToken}`)
      .send({ medicineId: "65f000000000000000000010", customPrice: 50 });
    expect(pricingRes.status).toBe(403);
  });
});
