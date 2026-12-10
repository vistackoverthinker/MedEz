import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  adjustBatchStockSchema,
  createBatchSchema,
  getBatchStatus,
  getMedicineStockStatus,
  medicineInputSchema
} from "@medez/shared";
import { createApp } from "../app.js";
import type { UserLookupFn } from "../middleware/auth.js";
import { computeFefoAllocation, type FefoCandidateBatch } from "../modules/batches/fefo.js";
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

describe("FEFO allocation engine", () => {
  const now = new Date("2026-12-10T00:00:00Z");

  const sampleBatches: FefoCandidateBatch[] = [
    {
      id: "batch-expired",
      batchNumber: "B-EXP",
      expiryDate: new Date("2026-11-01T00:00:00Z"),
      quantityAvailable: 100,
      quantityReserved: 0,
      salePrice: 40,
      isActive: true
    },
    {
      id: "batch-late",
      batchNumber: "B-LATE",
      expiryDate: new Date("2027-10-01T00:00:00Z"),
      quantityAvailable: 50,
      quantityReserved: 10,
      salePrice: 45,
      isActive: true
    },
    {
      id: "batch-soon",
      batchNumber: "B-SOON",
      expiryDate: new Date("2027-02-01T00:00:00Z"),
      quantityAvailable: 25,
      quantityReserved: 5,
      salePrice: 42,
      isActive: true
    },
    {
      id: "batch-inactive",
      batchNumber: "B-OFF",
      expiryDate: new Date("2027-01-01T00:00:00Z"),
      quantityAvailable: 200,
      quantityReserved: 0,
      salePrice: 39,
      isActive: false
    }
  ];

  it("allocates earliest non-expired sellable batches first and ignores expired/inactive batches", () => {
    const result = computeFefoAllocation(sampleBatches, 35, now);

    expect(result.shortfall).toBe(0);
    expect(result.totalAllocated).toBe(35);
    expect(result.allocations).toEqual([
      {
        batchId: "batch-soon",
        batchNumber: "B-SOON",
        expiryDate: "2027-02-01T00:00:00.000Z",
        quantity: 20,
        unitSalePrice: 42
      },
      {
        batchId: "batch-late",
        batchNumber: "B-LATE",
        expiryDate: "2027-10-01T00:00:00.000Z",
        quantity: 15,
        unitSalePrice: 45
      }
    ]);
  });

  it("reports exact shortfall when requested quantity exceeds valid sellable stock", () => {
    const result = computeFefoAllocation(sampleBatches, 80, now);
    expect(result.totalAllocated).toBe(60);
    expect(result.shortfall).toBe(20);
  });
});

describe("Inventory status classifiers and Phase 3 validation", () => {
  const now = new Date("2026-12-10T00:00:00Z");

  it("classifies batch expiry and medicine stock thresholds consistently", () => {
    expect(getBatchStatus("2026-12-01T00:00:00Z", 10, 90, now)).toBe("expired");
    expect(getBatchStatus("2027-01-15T00:00:00Z", 10, 90, now)).toBe("near_expiry");
    expect(getBatchStatus("2027-06-01T00:00:00Z", 0, 90, now)).toBe("depleted");
    expect(getBatchStatus("2027-06-01T00:00:00Z", 25, 90, now)).toBe("healthy");

    expect(getMedicineStockStatus(0, 20)).toBe("out_of_stock");
    expect(getMedicineStockStatus(15, 20)).toBe("low_stock");
    expect(getMedicineStockStatus(21, 20)).toBe("in_stock");
  });

  it("validates HSN/GST slabs, batch dates, and adjustment reasons", () => {
    const badGst = medicineInputSchema.safeParse({
      sku: "AMOX-500",
      name: "Amoxil 500",
      genericName: "Amoxicillin",
      manufacturer: "Cipla",
      dosageForm: "Capsule",
      packSize: "10x10",
      unit: "strip",
      hsnCode: "3004",
      gstRate: 15,
      mrp: 120,
      defaultSalePrice: 88
    });
    expect(badGst.success).toBe(false);

    const badDates = createBatchSchema.safeParse({
      medicineId: "65f000000000000000000010",
      batchNumber: "B101",
      manufactureDate: "2027-05-01",
      expiryDate: "2027-01-01",
      quantityReceived: 50,
      purchasePrice: 50,
      mrp: 100,
      salePrice: 80
    });
    expect(badDates.success).toBe(false);

    const missingReason = adjustBatchStockSchema.safeParse({
      adjustmentType: "expired_writeoff",
      quantity: 5,
      reason: ""
    });
    expect(missingReason.success).toBe(false);
  });

  it("restricts admin inventory endpoints from pharmacy clients", async () => {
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

    expect(
      (await request(app).get("/api/v1/admin/medicines").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/admin/batches").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/admin/suppliers").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/admin/movements").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);
  });
});
