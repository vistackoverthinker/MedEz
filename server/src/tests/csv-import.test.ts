import request from "supertest";
import { describe, expect, it } from "vitest";
import { suggestColumnMapping } from "@medez/shared";
import { createApp } from "../app.js";
import type { UserLookupFn } from "../middleware/auth.js";
import {
  buildBatchCompositeKey,
  buildErrorReportCsv,
  parseCsvContent,
  validateColumnMappingCompleteness,
  validateMappedCsvRows
} from "../modules/imports/csvParser.js";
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

describe("CSV import parser, mapping, validation, and duplicate detection", () => {
  const sampleCsv = [
    "item_code,medicine_name,salt,manufacturer,dosage_form,pack,unit,hsn,gst,batch_no,mfg_date,expiry_date,qty,ptr,mrp,pts",
    "MED-001,Dolo 650,Paracetamol 650mg,Micro Labs,Tablet,15 Tabs,strip,3004,12,B100,2026-01-01,2028-01-01,100,18.00,34.00,22.50",
    "MED-002,Azithral 500,Azithromycin 500mg,Alembic,Tablet,5 Tabs,strip,3004,12,B200,2026-02-01,2028-02-01,50,65.00,119.00,82.00",
    "MED-001,Dolo 650,Paracetamol 650mg,Micro Labs,Tablet,15 Tabs,strip,3004,12,B100,2026-01-01,2028-01-01,20,18.00,34.00,22.50",
    "MED-003,BadRow,Salt,Cipla,Tablet,10s,strip,3004,15,B300,2026-01-01,2028-01-01,10,10.00,20.00,15.00"
  ].join("\n");

  it("auto-suggests canonical mappings from common pharma CSV aliases", () => {
    const parsed = parseCsvContent(sampleCsv);
    const mapping = suggestColumnMapping(parsed.headers);

    expect(mapping.sku).toBe("item_code");
    expect(mapping.genericName).toBe("salt");
    expect(mapping.batchNumber).toBe("batch_no");
    expect(mapping.quantityReceived).toBe("qty");
    expect(mapping.purchasePrice).toBe("ptr");
    expect(mapping.salePrice).toBe("pts");
    expect(validateColumnMappingCompleteness(mapping as Record<string, string>, parsed.headers)).toEqual([]);
  });

  it("validates rows, flags existing DB and intra-file duplicates, and builds CSV error report", () => {
    const parsed = parseCsvContent(sampleCsv);
    const mapping = suggestColumnMapping(parsed.headers) as Record<string, string>;

    const result = validateMappedCsvRows({
      rows: parsed.rows,
      columnMapping: mapping,
      duplicateStrategy: "skip",
      existingSkus: new Set(["MED-001", "MED-002"]),
      existingBatchKeys: new Set([buildBatchCompositeKey("MED-002", "B200")])
    });

    // Row 2 (MED-001 B100) valid & reuses existing medicine
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0]?.data.sku).toBe("MED-001");
    expect(result.validRows[0]?.reusesExistingMedicine).toBe(true);

    // Row 3 (MED-002 B200 exists in DB) + Row 4 (MED-001 B100 duplicate in file)
    expect(result.duplicateErrors).toHaveLength(2);

    // Row 5 has invalid GST rate (15%)
    expect(result.validationErrors).toHaveLength(1);
    expect(result.validationErrors[0]?.rowNumber).toBe(5);

    const errorCsv = buildErrorReportCsv([
      ...result.validationErrors,
      ...result.duplicateErrors
    ]);
    expect(errorCsv).toContain("rowNumber,sku,batchNumber,field,message");
    expect(errorCsv).toContain("MED-003");
    expect(errorCsv).toContain("MED-002");
  });

  it("treats duplicates as blocking errors under reject strategy", () => {
    const parsed = parseCsvContent(sampleCsv);
    const mapping = suggestColumnMapping(parsed.headers) as Record<string, string>;

    const result = validateMappedCsvRows({
      rows: parsed.rows,
      columnMapping: mapping,
      duplicateStrategy: "reject",
      existingSkus: new Set(),
      existingBatchKeys: new Set([buildBatchCompositeKey("MED-002", "B200")])
    });

    // 1 schema error + 2 duplicate errors
    expect(result.validationErrors).toHaveLength(3);
  });
});

describe("Phase 4 CSV import route security", () => {
  it("blocks pharmacy clients and rejects non-CSV uploads", async () => {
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

    const clientAttempt = await request(app)
      .get("/api/v1/admin/imports")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(clientAttempt.status).toBe(403);

    const badFileRes = await request(app)
      .post("/api/v1/admin/imports/upload")
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", Buffer.from("not a csv"), {
        filename: "payload.exe",
        contentType: "application/octet-stream"
      });
    expect(badFileRes.status).toBe(400);
    expect(badFileRes.body.error.code).toBe("INVALID_FILE_TYPE");
  });
});
