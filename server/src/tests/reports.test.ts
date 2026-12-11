import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import type { UserLookupFn } from "../middleware/auth.js";
import {
  buildExpiryReport,
  buildInventoryReport,
  buildOrderHistoryReport,
  buildPortalSpendReport,
  buildReceivablesReport,
  buildSalesReport,
  formatReportAsCsv
} from "../modules/reports/reportBuilders.js";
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

describe("Phase 9 report builders and CSV formatting", () => {
  const now = new Date("2026-12-11T00:00:00Z");

  it("computes sales, GST, credit notes, and top medicines/clients accurately", () => {
    const report = buildSalesReport(
      [
        {
          id: "inv-1",
          documentType: "tax_invoice",
          status: "paid",
          issuedAt: new Date("2026-12-10T10:00:00Z"),
          clientCode: "PH-01",
          pharmacyName: "Shreeji Pharmacy",
          taxableSubtotal: 1000,
          cgstTotal: 60,
          sgstTotal: 60,
          igstTotal: 0,
          totalTaxAmount: 120,
          grandTotal: 1120,
          amountPaid: 1120,
          balanceDue: 0
        },
        {
          id: "inv-2",
          documentType: "tax_invoice",
          status: "cancelled",
          issuedAt: new Date("2026-12-10T11:00:00Z"),
          clientCode: "PH-02",
          pharmacyName: "Cancelled Rx",
          taxableSubtotal: 500,
          cgstTotal: 30,
          sgstTotal: 30,
          igstTotal: 0,
          totalTaxAmount: 60,
          grandTotal: 560,
          amountPaid: 0,
          balanceDue: 0
        },
        {
          id: "cn-1",
          documentType: "credit_note",
          status: "credit_note",
          issuedAt: new Date("2026-12-11T09:00:00Z"),
          clientCode: "PH-02",
          pharmacyName: "Cancelled Rx",
          taxableSubtotal: 200,
          cgstTotal: 12,
          sgstTotal: 12,
          igstTotal: 0,
          totalTaxAmount: 24,
          grandTotal: 224,
          amountPaid: 0,
          balanceDue: 0
        }
      ],
      [
        {
          invoiceId: "inv-1",
          medicineSku: "MED-001",
          medicineName: "Dolo 650",
          quantity: 10,
          taxableAmount: 1000,
          lineTotal: 1120
        },
        {
          invoiceId: "inv-2",
          medicineSku: "MED-002",
          medicineName: "Ignored Cancelled",
          quantity: 5,
          taxableAmount: 500,
          lineTotal: 560
        }
      ]
    );

    expect(report.summary.invoiceCount).toBe(1);
    expect(report.summary.creditNoteCount).toBe(1);
    expect(report.summary.grandTotal).toBe(1120);
    expect(report.summary.creditNotesTotal).toBe(224);
    expect(report.summary.netSales).toBe(896);
    expect(report.topMedicines).toHaveLength(1);
    expect(report.topMedicines[0]?.medicineSku).toBe("MED-001");
    expect(formatReportAsCsv("sales", report)).toContain("2026-12-10");
  });

  it("computes inventory valuation and expiry horizon buckets", () => {
    const medicines = [
      { id: "m1", sku: "SKU-1", name: "Med A", manufacturer: "Cipla", lowStockThreshold: 20 },
      { id: "m2", sku: "SKU-2", name: "Med B", manufacturer: "Sun", lowStockThreshold: null }
    ];
    const batches = [
      {
        medicineId: "m1",
        medicineSku: "SKU-1",
        medicineName: "Med A",
        batchNumber: "B-EXP",
        expiryDate: new Date("2026-12-01T00:00:00Z"),
        quantityAvailable: 10,
        quantityReserved: 0,
        purchasePrice: 50,
        salePrice: 70,
        mrp: 100,
        isActive: true
      },
      {
        medicineId: "m1",
        medicineSku: "SKU-1",
        medicineName: "Med A",
        batchNumber: "B-20D",
        expiryDate: new Date("2026-12-31T00:00:00Z"),
        quantityAvailable: 15,
        quantityReserved: 5,
        purchasePrice: 50,
        salePrice: 80,
        mrp: 100,
        isActive: true
      },
      {
        medicineId: "m2",
        medicineSku: "SKU-2",
        medicineName: "Med B",
        batchNumber: "B-OK",
        expiryDate: new Date("2027-08-01T00:00:00Z"),
        quantityAvailable: 40,
        quantityReserved: 0,
        purchasePrice: 30,
        salePrice: 45,
        mrp: 60,
        isActive: true
      }
    ];

    const inv = buildInventoryReport(medicines, batches, 20, now);
    expect(inv.summary.lowStockCount).toBe(1);
    expect(inv.summary.inStockCount).toBe(1);
    expect(inv.summary.totalSellableUnits).toBe(50);
    expect(inv.summary.totalPurchaseValue).toBe(15 * 50 + 40 * 30);

    const exp = buildExpiryReport(batches, 90, now);
    expect(exp.summary.expiredBatchesCount).toBe(1);
    expect(exp.summary.within30DaysCount).toBe(1);
    expect(exp.summary.expiredStockValue).toBe(700);
    expect(exp.summary.nearExpiryStockValue).toBe(1200);
  });

  it("computes receivables aging, order history, and portal spend summary", () => {
    const receivables = buildReceivablesReport(
      [
        {
          documentType: "tax_invoice",
          status: "issued",
          balanceDue: 1000,
          dueDate: new Date("2026-12-20T00:00:00Z"),
          issuedAt: new Date("2026-12-01T00:00:00Z"),
          clientCode: "PH-01",
          pharmacyName: "Shreeji"
        },
        {
          documentType: "tax_invoice",
          status: "partially_paid",
          balanceDue: 500,
          dueDate: new Date("2026-10-01T00:00:00Z"),
          issuedAt: new Date("2026-09-01T00:00:00Z"),
          clientCode: "PH-02",
          pharmacyName: "Care Rx"
        }
      ],
      now
    );

    expect(receivables.summary.totalOutstanding).toBe(1500);
    expect(receivables.summary.currentNotOverdue).toBe(1000);
    expect(receivables.summary.overdue60Plus).toBe(500);

    const orders = buildOrderHistoryReport([
      {
        orderNumber: "ORD-1",
        clientCode: "PH-01",
        pharmacyName: "Shreeji",
        status: "delivered",
        itemCount: 2,
        estimatedGrandTotal: 1120,
        createdAt: now
      }
    ]);
    expect(orders.summary.totalOrders).toBe(1);

    const portal = buildPortalSpendReport(
      [
        {
          orderNumber: "ORD-1",
          clientCode: "PH-01",
          pharmacyName: "Shreeji",
          status: "delivered",
          itemCount: 2,
          estimatedGrandTotal: 1120,
          createdAt: now
        }
      ],
      [
        {
          id: "inv-1",
          documentType: "tax_invoice",
          status: "partially_paid",
          issuedAt: now,
          clientCode: "PH-01",
          pharmacyName: "Shreeji",
          taxableSubtotal: 1000,
          cgstTotal: 60,
          sgstTotal: 60,
          igstTotal: 0,
          totalTaxAmount: 120,
          grandTotal: 1120,
          amountPaid: 400,
          balanceDue: 720
        }
      ]
    );
    expect(portal.summary.deliveredOrders).toBe(1);
    expect(portal.summary.totalBalanceDue).toBe(720);
  });
});

describe("Phase 9 report RBAC and client isolation", () => {
  it("restricts distributor reports from pharmacy clients and validates report types", async () => {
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
      (await request(app).get("/api/v1/admin/reports/sales").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/admin/reports/inventory").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/portal/reports/summary").set("Authorization", `Bearer ${adminToken}`)).status
    ).toBe(403);

    const badType = await request(app)
      .get("/api/v1/admin/reports/unknown/export.csv")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(badType.status).toBe(400);
    expect(badType.body.error.code).toBe("INVALID_REPORT_TYPE");

    const crossClient = await request(app)
      .get("/api/v1/portal/reports/summary?clientId=65f000000000000000000099")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(crossClient.status).toBe(403);
    expect(crossClient.body.error.code).toBe("CLIENT_ISOLATION_VIOLATION");
  });
});
