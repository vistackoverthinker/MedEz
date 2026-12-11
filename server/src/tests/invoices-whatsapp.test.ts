import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  buildInvoiceWhatsAppPayload,
  cancelInvoiceSchema,
  confirmOrderSchema,
  normalizeIndianPhoneForWhatsApp,
  recordPaymentSchema,
  type InvoiceDetailView
} from "@medez/shared";
import { createApp } from "../app.js";
import type { UserLookupFn } from "../middleware/auth.js";
import { renderInvoicePdfBuffer } from "../modules/invoices/invoicePdf.js";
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

describe("WhatsApp click-to-chat formatting and PDFKit generation", () => {
  it("normalizes Indian phone numbers and builds WhatsApp invoice payloads", () => {
    expect(normalizeIndianPhoneForWhatsApp("9876543210")).toBe("919876543210");
    expect(normalizeIndianPhoneForWhatsApp("+91 98765-43210")).toBe("919876543210");
    expect(normalizeIndianPhoneForWhatsApp("09876543210")).toBe("919876543210");
    expect(normalizeIndianPhoneForWhatsApp("")).toBeNull();

    const payload = buildInvoiceWhatsAppPayload({
      invoiceNumber: "MEZ-2026-0001",
      documentType: "tax_invoice",
      orderNumber: "ORD-20261211-ABC123",
      pharmacyName: "Shreeji Medicals",
      supplierName: "MedEz Pharma Distributors",
      recipientPhone: "9876543210",
      isIntraState: true,
      taxableSubtotal: 1000,
      cgstTotal: 60,
      sgstTotal: 60,
      igstTotal: 0,
      grandTotal: 1120,
      balanceDue: 1120,
      dueDate: "2027-01-10T00:00:00.000Z",
      itemCount: 2
    });

    expect(payload.recipientDigits).toBe("919876543210");
    expect(payload.whatsappUrl).toContain("https://wa.me/919876543210?text=");
    expect(payload.messageText).toContain("MEZ-2026-0001");
    expect(payload.messageText).toContain("CGST: Rs.60.00 | SGST: Rs.60.00");
    expect(payload.messageText).toContain("Grand Total: Rs.1120.00");
  });

  it("renders a valid PDF document buffer for an immutable GST invoice snapshot", async () => {
    const sampleInvoice: InvoiceDetailView = {
      id: "inv-1",
      invoiceNumber: "MEZ-2026-0001",
      documentType: "tax_invoice",
      orderId: "ord-1",
      orderNumber: "ORD-20261211-ABC123",
      originalInvoiceId: null,
      originalInvoiceNumber: null,
      clientId: "65f000000000000000000001",
      clientSnapshot: {
        clientCode: "PH-001",
        pharmacyName: "Shreeji Medicals",
        legalName: "Shreeji Medicals",
        ownerName: "Rajesh Patel",
        phone: "9876543210",
        whatsappNumber: "9876543210",
        email: "shreeji@rx.in",
        gstin: "24ABCDE1234F1Z5",
        drugLicenseNumber: "GJ-AMD-20B-100",
        addressLine1: "CG Road",
        addressLine2: "",
        city: "Ahmedabad",
        state: "Gujarat",
        stateCode: "24",
        pincode: "380009"
      },
      supplierSnapshot: {
        companyName: "MedEz Pharma Distributors",
        legalName: "MedEz Pharma Distributors Pvt Ltd",
        gstin: "24ZZZZZ9999Z1Z5",
        drugLicenseForm20B: "20B-123",
        drugLicenseForm21B: "21B-456",
        addressLine1: "GIDC Estate",
        addressLine2: "",
        city: "Ahmedabad",
        state: "Gujarat",
        stateCode: "24",
        pincode: "380015",
        phone: "07940000000",
        email: "billing@medez.local",
        bankName: "HDFC Bank",
        accountNumber: "502000112233",
        ifscCode: "HDFC0000123",
        branch: "Navrangpura",
        termsAndConditions: "Subject to Ahmedabad jurisdiction."
      },
      isIntraState: true,
      taxableSubtotal: 1000,
      cgstTotal: 60,
      sgstTotal: 60,
      igstTotal: 0,
      totalTaxAmount: 120,
      roundOff: 0,
      grandTotal: 1120,
      amountPaid: 0,
      balanceDue: 1120,
      status: "issued",
      issuedAt: "2026-12-11T09:00:00.000Z",
      dueDate: "2027-01-10T09:00:00.000Z",
      cancelledAt: null,
      cancellationReason: "",
      itemCount: 1,
      whatsappShare: {
        recipientPhone: "9876543210",
        recipientDigits: "919876543210",
        whatsappUrl: "https://wa.me/919876543210?text=test",
        messageText: "test"
      },
      items: [
        {
          id: "item-1",
          medicineId: "med-1",
          medicineSku: "MED-001",
          medicineName: "Dolo 650",
          genericName: "Paracetamol 650mg",
          packSize: "15 Tabs",
          unit: "strip",
          hsnCode: "3004",
          gstRate: 12,
          quantity: 10,
          unitPrice: 100,
          taxableAmount: 1000,
          cgstRate: 6,
          sgstRate: 6,
          igstRate: 0,
          cgstAmount: 60,
          sgstAmount: 60,
          igstAmount: 0,
          lineTotal: 1120,
          batchAllocations: [
            { batchNumber: "B100", expiryDate: "2028-01-01T00:00:00.000Z", quantity: 10 }
          ]
        }
      ],
      payments: []
    };

    const buffer = await renderInvoicePdfBuffer(sampleInvoice);
    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(500);
  });

  it("validates autoGenerateInvoice default, payment, and cancellation schemas", () => {
    const confirmed = confirmOrderSchema.parse({});
    expect(confirmed.autoGenerateInvoice).toBe(true);

    expect(recordPaymentSchema.safeParse({ amount: 0, paymentMode: "upi" }).success).toBe(false);
    expect(cancelInvoiceSchema.safeParse({ reason: "no" }).success).toBe(false);
  });
});

describe("Phase 8 invoice RBAC and client isolation", () => {
  it("enforces role and client isolation across admin and portal invoice routes", async () => {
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
      (await request(app).get("/api/v1/admin/invoices").set("Authorization", `Bearer ${clientToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/portal/invoices").set("Authorization", `Bearer ${adminToken}`)).status
    ).toBe(403);

    const crossClient = await request(app)
      .get("/api/v1/portal/invoices?clientId=65f000000000000000000099")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(crossClient.status).toBe(403);
    expect(crossClient.body.error.code).toBe("CLIENT_ISOLATION_VIOLATION");
  });
});
