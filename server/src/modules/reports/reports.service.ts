import mongoose from "mongoose";
import type {
  ExpiryReportResponse,
  InventoryReportResponse,
  OrderHistoryReportResponse,
  PortalSpendReportResponse,
  ReceivablesReportResponse,
  ReportDateRangeQuery,
  ReportType,
  SalesReportResponse
} from "@medez/shared";
import { InvoiceModel } from "../../models/Invoice.js";
import { InvoiceItemModel } from "../../models/InvoiceItem.js";
import { MedicineModel } from "../../models/Medicine.js";
import { MedicineBatchModel } from "../../models/MedicineBatch.js";
import { OrderModel } from "../../models/Order.js";
import { getInventoryThresholds } from "../medicines/medicines.service.js";
import {
  buildExpiryReport,
  buildInventoryReport,
  buildOrderHistoryReport,
  buildPortalSpendReport,
  buildReceivablesReport,
  buildSalesReport,
  formatReportAsCsv
} from "./reportBuilders.js";

function buildDateFilter(field: string, query: ReportDateRangeQuery): Record<string, unknown> {
  if (!query.from && !query.to) return {};
  const range: Record<string, Date> = {};
  if (query.from) {
    const dt = new Date(query.from);
    if (!Number.isNaN(dt.getTime())) range.$gte = dt;
  }
  if (query.to) {
    const dt = new Date(query.to);
    if (!Number.isNaN(dt.getTime())) {
      dt.setUTCHours(23, 59, 59, 999);
      range.$lte = dt;
    }
  }
  return Object.keys(range).length > 0 ? { [field]: range } : {};
}

export async function getSalesReport(query: ReportDateRangeQuery): Promise<SalesReportResponse> {
  const filter = buildDateFilter("issuedAt", query);
  const invoices = await InvoiceModel.find(filter)
    .select(
      "documentType status issuedAt clientSnapshot taxableSubtotal cgstTotal sgstTotal igstTotal totalTaxAmount grandTotal amountPaid balanceDue"
    )
    .lean();

  const invoiceIds = invoices.map((i) => i._id);
  const items =
    invoiceIds.length > 0
      ? await InvoiceItemModel.find({ invoiceId: { $in: invoiceIds } })
          .select("invoiceId medicineSku medicineName quantity taxableAmount lineTotal")
          .lean()
      : [];

  return buildSalesReport(
    invoices.map((i) => ({
      id: String(i._id),
      documentType: i.documentType,
      status: i.status,
      issuedAt: i.issuedAt,
      clientCode: i.clientSnapshot.clientCode,
      pharmacyName: i.clientSnapshot.pharmacyName,
      taxableSubtotal: i.taxableSubtotal,
      cgstTotal: i.cgstTotal,
      sgstTotal: i.sgstTotal,
      igstTotal: i.igstTotal,
      totalTaxAmount: i.totalTaxAmount,
      grandTotal: i.grandTotal,
      amountPaid: i.amountPaid,
      balanceDue: i.balanceDue
    })),
    items.map((item) => ({
      invoiceId: String(item.invoiceId),
      medicineSku: item.medicineSku,
      medicineName: item.medicineName,
      quantity: item.quantity,
      taxableAmount: item.taxableAmount,
      lineTotal: item.lineTotal
    }))
  );
}

export async function getInventoryValuationReport(): Promise<InventoryReportResponse> {
  const [{ defaultLowStockThreshold }, medicines, batches] = await Promise.all([
    getInventoryThresholds(),
    MedicineModel.find({ isActive: true })
      .select("sku name manufacturer lowStockThreshold")
      .lean(),
    MedicineBatchModel.find({ isActive: true, quantityAvailable: { $gt: 0 } })
      .select("medicineId batchNumber expiryDate quantityAvailable quantityReserved purchasePrice salePrice mrp isActive")
      .lean()
  ]);

  return buildInventoryReport(
    medicines.map((m) => ({
      id: String(m._id),
      sku: m.sku,
      name: m.name,
      manufacturer: m.manufacturer,
      lowStockThreshold: m.lowStockThreshold
    })),
    batches.map((b) => ({
      medicineId: String(b.medicineId),
      batchNumber: b.batchNumber,
      expiryDate: b.expiryDate,
      quantityAvailable: b.quantityAvailable,
      quantityReserved: b.quantityReserved,
      purchasePrice: b.purchasePrice,
      salePrice: b.salePrice,
      mrp: b.mrp,
      isActive: b.isActive
    })),
    defaultLowStockThreshold
  );
}

export async function getExpiryRiskReport(): Promise<ExpiryReportResponse> {
  const [{ nearExpiryDays }, batches] = await Promise.all([
    getInventoryThresholds(),
    MedicineBatchModel.find({ isActive: true, quantityAvailable: { $gt: 0 } })
      .populate("medicineId", "sku name")
      .select("medicineId batchNumber expiryDate quantityAvailable quantityReserved purchasePrice salePrice mrp isActive")
      .lean()
  ]);

  return buildExpiryReport(
    batches.map((b) => {
      const med = b.medicineId as unknown as { _id: unknown; sku?: string; name?: string } | null;
      return {
        medicineId: med ? String(med._id) : String(b.medicineId),
        medicineSku: med?.sku ?? "",
        medicineName: med?.name ?? "Unknown",
        batchNumber: b.batchNumber,
        expiryDate: b.expiryDate,
        quantityAvailable: b.quantityAvailable,
        quantityReserved: b.quantityReserved,
        purchasePrice: b.purchasePrice,
        salePrice: b.salePrice,
        mrp: b.mrp,
        isActive: b.isActive
      };
    }),
    nearExpiryDays
  );
}

export async function getReceivablesAgingReport(): Promise<ReceivablesReportResponse> {
  const invoices = await InvoiceModel.find({
    documentType: "tax_invoice",
    status: { $in: ["issued", "partially_paid"] },
    balanceDue: { $gt: 0 }
  })
    .select("documentType status balanceDue dueDate issuedAt clientSnapshot")
    .lean();

  return buildReceivablesReport(
    invoices.map((i) => ({
      documentType: i.documentType,
      status: i.status,
      balanceDue: i.balanceDue,
      dueDate: i.dueDate,
      issuedAt: i.issuedAt,
      clientCode: i.clientSnapshot.clientCode,
      pharmacyName: i.clientSnapshot.pharmacyName
    }))
  );
}

export async function getOrderHistoryReport(
  query: ReportDateRangeQuery
): Promise<OrderHistoryReportResponse> {
  const filter = buildDateFilter("createdAt", query);
  const orders = await OrderModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(query.limit)
    .select("orderNumber clientCode pharmacyName status itemCount estimatedGrandTotal createdAt")
    .lean();

  return buildOrderHistoryReport(
    orders.map((o) => ({
      orderNumber: o.orderNumber,
      clientCode: o.clientCode,
      pharmacyName: o.pharmacyName,
      status: o.status,
      itemCount: o.itemCount,
      estimatedGrandTotal: o.estimatedGrandTotal,
      createdAt: o.createdAt
    }))
  );
}

export async function exportReportCsvByType(
  reportType: ReportType,
  query: ReportDateRangeQuery
): Promise<{ fileName: string; csv: string }> {
  let csv: string;
  switch (reportType) {
    case "sales":
      csv = formatReportAsCsv("sales", await getSalesReport(query));
      break;
    case "inventory":
      csv = formatReportAsCsv("inventory", await getInventoryValuationReport());
      break;
    case "expiry":
      csv = formatReportAsCsv("expiry", await getExpiryRiskReport());
      break;
    case "receivables":
      csv = formatReportAsCsv("receivables", await getReceivablesAgingReport());
      break;
    case "orders":
      csv = formatReportAsCsv("orders", await getOrderHistoryReport(query));
      break;
  }

  return {
    fileName: `medez-${reportType}-report.csv`,
    csv
  };
}

export async function getPortalSpendSummary(
  clientId: string
): Promise<PortalSpendReportResponse> {
  const clientObjectId = new mongoose.Types.ObjectId(clientId);
  const [orders, invoices] = await Promise.all([
    OrderModel.find({ clientId: clientObjectId })
      .sort({ createdAt: -1 })
      .select("orderNumber clientCode pharmacyName status itemCount estimatedGrandTotal createdAt")
      .lean(),
    InvoiceModel.find({ clientId: clientObjectId })
      .sort({ issuedAt: -1 })
      .select(
        "documentType status issuedAt clientSnapshot taxableSubtotal cgstTotal sgstTotal igstTotal totalTaxAmount grandTotal amountPaid balanceDue"
      )
      .lean()
  ]);

  return buildPortalSpendReport(
    orders.map((o) => ({
      orderNumber: o.orderNumber,
      clientCode: o.clientCode,
      pharmacyName: o.pharmacyName,
      status: o.status,
      itemCount: o.itemCount,
      estimatedGrandTotal: o.estimatedGrandTotal,
      createdAt: o.createdAt
    })),
    invoices.map((i) => ({
      id: String(i._id),
      documentType: i.documentType,
      status: i.status,
      issuedAt: i.issuedAt,
      clientCode: i.clientSnapshot.clientCode,
      pharmacyName: i.clientSnapshot.pharmacyName,
      taxableSubtotal: i.taxableSubtotal,
      cgstTotal: i.cgstTotal,
      sgstTotal: i.sgstTotal,
      igstTotal: i.igstTotal,
      totalTaxAmount: i.totalTaxAmount,
      grandTotal: i.grandTotal,
      amountPaid: i.amountPaid,
      balanceDue: i.balanceDue
    }))
  );
}
