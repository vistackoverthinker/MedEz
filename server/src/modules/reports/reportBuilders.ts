import Papa from "papaparse";
import {
  getBatchStatus,
  getDaysUntilExpiry,
  getMedicineStockStatus,
  ORDER_STATUSES,
  STOCK_STATUSES,
  type ExpiryReportResponse,
  type InventoryReportResponse,
  type InvoiceDocumentType,
  type InvoiceStatus,
  type OrderHistoryReportResponse,
  type OrderStatus,
  type PortalSpendReportResponse,
  type ReceivablesReportResponse,
  type ReportType,
  type SalesReportResponse
} from "@medez/shared";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function roundMoney(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

export interface SalesInvoiceInput {
  id: string;
  documentType: InvoiceDocumentType;
  status: InvoiceStatus;
  issuedAt: Date;
  clientCode: string;
  pharmacyName: string;
  taxableSubtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTaxAmount: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
}

export interface SalesInvoiceItemInput {
  invoiceId: string;
  medicineSku: string;
  medicineName: string;
  quantity: number;
  taxableAmount: number;
  lineTotal: number;
}

export function buildSalesReport(
  invoices: SalesInvoiceInput[],
  items: SalesInvoiceItemInput[]
): SalesReportResponse {
  const activeTaxInvoices = invoices.filter(
    (inv) => inv.documentType === "tax_invoice" && inv.status !== "cancelled"
  );
  const creditNotes = invoices.filter((inv) => inv.documentType === "credit_note");
  const activeInvoiceIds = new Set(activeTaxInvoices.map((i) => i.id));

  let taxableSubtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;
  let totalTaxAmount = 0;
  let grandTotal = 0;
  let totalCollected = 0;
  let totalOutstanding = 0;

  const dailyMap = new Map<
    string,
    { date: string; taxableAmount: number; taxAmount: number; grandTotal: number; invoiceCount: number }
  >();
  const clientMap = new Map<
    string,
    { clientCode: string; pharmacyName: string; invoiceCount: number; grandTotal: number; balanceDue: number }
  >();

  for (const inv of activeTaxInvoices) {
    taxableSubtotal = roundMoney(taxableSubtotal + inv.taxableSubtotal);
    cgstTotal = roundMoney(cgstTotal + inv.cgstTotal);
    sgstTotal = roundMoney(sgstTotal + inv.sgstTotal);
    igstTotal = roundMoney(igstTotal + inv.igstTotal);
    totalTaxAmount = roundMoney(totalTaxAmount + inv.totalTaxAmount);
    grandTotal = roundMoney(grandTotal + inv.grandTotal);
    totalCollected = roundMoney(totalCollected + inv.amountPaid);
    totalOutstanding = roundMoney(totalOutstanding + inv.balanceDue);

    const dateKey = inv.issuedAt.toISOString().slice(0, 10);
    const day = dailyMap.get(dateKey) ?? {
      date: dateKey,
      taxableAmount: 0,
      taxAmount: 0,
      grandTotal: 0,
      invoiceCount: 0
    };
    day.taxableAmount = roundMoney(day.taxableAmount + inv.taxableSubtotal);
    day.taxAmount = roundMoney(day.taxAmount + inv.totalTaxAmount);
    day.grandTotal = roundMoney(day.grandTotal + inv.grandTotal);
    day.invoiceCount += 1;
    dailyMap.set(dateKey, day);

    const clientEntry = clientMap.get(inv.clientCode) ?? {
      clientCode: inv.clientCode,
      pharmacyName: inv.pharmacyName,
      invoiceCount: 0,
      grandTotal: 0,
      balanceDue: 0
    };
    clientEntry.invoiceCount += 1;
    clientEntry.grandTotal = roundMoney(clientEntry.grandTotal + inv.grandTotal);
    clientEntry.balanceDue = roundMoney(clientEntry.balanceDue + inv.balanceDue);
    clientMap.set(inv.clientCode, clientEntry);
  }

  const creditNotesTotal = roundMoney(
    creditNotes.reduce((sum, cn) => sum + cn.grandTotal, 0)
  );

  const medMap = new Map<
    string,
    { medicineSku: string; medicineName: string; quantity: number; taxableAmount: number; totalAmount: number }
  >();
  for (const item of items) {
    if (!activeInvoiceIds.has(item.invoiceId)) continue;
    const med = medMap.get(item.medicineSku) ?? {
      medicineSku: item.medicineSku,
      medicineName: item.medicineName,
      quantity: 0,
      taxableAmount: 0,
      totalAmount: 0
    };
    med.quantity += item.quantity;
    med.taxableAmount = roundMoney(med.taxableAmount + item.taxableAmount);
    med.totalAmount = roundMoney(med.totalAmount + item.lineTotal);
    medMap.set(item.medicineSku, med);
  }

  return {
    summary: {
      invoiceCount: activeTaxInvoices.length,
      creditNoteCount: creditNotes.length,
      taxableSubtotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      totalTaxAmount,
      grandTotal,
      creditNotesTotal,
      netSales: roundMoney(grandTotal - creditNotesTotal),
      totalCollected,
      totalOutstanding
    },
    dailyTrend: [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    topMedicines: [...medMap.values()].sort((a, b) => b.totalAmount - a.totalAmount).slice(0, 15),
    topClients: [...clientMap.values()].sort((a, b) => b.grandTotal - a.grandTotal).slice(0, 15)
  };
}

export interface InventoryMedicineInput {
  id: string;
  sku: string;
  name: string;
  manufacturer: string;
  lowStockThreshold: number | null;
}

export interface InventoryBatchInput {
  medicineId: string;
  medicineSku?: string;
  medicineName?: string;
  batchNumber: string;
  expiryDate: Date;
  quantityAvailable: number;
  quantityReserved: number;
  purchasePrice: number;
  salePrice: number;
  mrp: number;
  isActive: boolean;
}

export function buildInventoryReport(
  medicines: InventoryMedicineInput[],
  batches: InventoryBatchInput[],
  defaultLowStockThreshold: number,
  now: Date = new Date()
): InventoryReportResponse {
  const batchesByMed = new Map<string, InventoryBatchInput[]>();
  for (const b of batches) {
    if (!b.isActive || b.quantityAvailable <= 0) continue;
    const list = batchesByMed.get(b.medicineId) ?? [];
    list.push(b);
    batchesByMed.set(b.medicineId, list);
  }

  let totalSellableUnits = 0;
  let totalPurchaseValue = 0;
  let totalWholesaleValue = 0;
  let totalMrpValue = 0;
  const counts = { in_stock: 0, low_stock: 0, out_of_stock: 0 };

  const items = medicines.map((med) => {
    const medBatches = batchesByMed.get(med.id) ?? [];
    let sellableQuantity = 0;
    let purchaseValue = 0;
    let wholesaleValue = 0;
    let mrpValue = 0;

    for (const b of medBatches) {
      if (b.expiryDate.getTime() <= now.getTime()) continue;
      const sellable = Math.max(0, b.quantityAvailable - b.quantityReserved);
      sellableQuantity += sellable;
      purchaseValue = roundMoney(purchaseValue + b.quantityAvailable * b.purchasePrice);
      wholesaleValue = roundMoney(wholesaleValue + b.quantityAvailable * b.salePrice);
      mrpValue = roundMoney(mrpValue + b.quantityAvailable * b.mrp);
    }

    const effectiveThreshold = med.lowStockThreshold ?? defaultLowStockThreshold;
    const stockStatus = getMedicineStockStatus(sellableQuantity, effectiveThreshold);
    counts[stockStatus] += 1;

    totalSellableUnits += sellableQuantity;
    totalPurchaseValue = roundMoney(totalPurchaseValue + purchaseValue);
    totalWholesaleValue = roundMoney(totalWholesaleValue + wholesaleValue);
    totalMrpValue = roundMoney(totalMrpValue + mrpValue);

    return {
      sku: med.sku,
      name: med.name,
      manufacturer: med.manufacturer,
      stockStatus,
      sellableQuantity,
      effectiveThreshold,
      purchaseValue,
      wholesaleValue
    };
  });

  return {
    summary: {
      totalMedicines: medicines.length,
      inStockCount: counts.in_stock,
      lowStockCount: counts.low_stock,
      outOfStockCount: counts.out_of_stock,
      totalSellableUnits,
      totalPurchaseValue,
      totalWholesaleValue,
      totalMrpValue
    },
    stockDistribution: STOCK_STATUSES.map((status) => ({
      status,
      count: counts[status]
    })),
    items: items.sort((a, b) => a.sellableQuantity - b.sellableQuantity)
  };
}

export function buildExpiryReport(
  batches: InventoryBatchInput[],
  nearExpiryDays: number,
  now: Date = new Date()
): ExpiryReportResponse {
  const bucketStats = new Map<string, { batchCount: number; units: number; wholesaleValue: number }>([
    ["Expired", { batchCount: 0, units: 0, wholesaleValue: 0 }],
    ["0-30 Days", { batchCount: 0, units: 0, wholesaleValue: 0 }],
    ["31-60 Days", { batchCount: 0, units: 0, wholesaleValue: 0 }],
    [`61-${nearExpiryDays} Days`, { batchCount: 0, units: 0, wholesaleValue: 0 }],
    [`>${nearExpiryDays} Days`, { batchCount: 0, units: 0, wholesaleValue: 0 }]
  ]);

  let expiredBatchesCount = 0;
  let within30DaysCount = 0;
  let within60DaysCount = 0;
  let withinNearExpiryCount = 0;
  let expiredStockValue = 0;
  let nearExpiryStockValue = 0;

  const formattedBatches: ExpiryReportResponse["batches"] = [];

  for (const b of batches) {
    if (!b.isActive || b.quantityAvailable <= 0) continue;
    const status = getBatchStatus(b.expiryDate, b.quantityAvailable, nearExpiryDays, now);
    const daysUntilExpiry = getDaysUntilExpiry(b.expiryDate, now);
    const wholesaleValue = roundMoney(b.quantityAvailable * b.salePrice);

    let bucketKey = `>${nearExpiryDays} Days`;
    if (daysUntilExpiry <= 0) {
      bucketKey = "Expired";
      expiredBatchesCount += 1;
      expiredStockValue = roundMoney(expiredStockValue + wholesaleValue);
    } else if (daysUntilExpiry <= 30) {
      bucketKey = "0-30 Days";
      within30DaysCount += 1;
      withinNearExpiryCount += 1;
      nearExpiryStockValue = roundMoney(nearExpiryStockValue + wholesaleValue);
    } else if (daysUntilExpiry <= 60) {
      bucketKey = "31-60 Days";
      within60DaysCount += 1;
      withinNearExpiryCount += 1;
      nearExpiryStockValue = roundMoney(nearExpiryStockValue + wholesaleValue);
    } else if (daysUntilExpiry <= nearExpiryDays) {
      bucketKey = `61-${nearExpiryDays} Days`;
      withinNearExpiryCount += 1;
      nearExpiryStockValue = roundMoney(nearExpiryStockValue + wholesaleValue);
    }

    const entry = bucketStats.get(bucketKey)!;
    entry.batchCount += 1;
    entry.units += b.quantityAvailable;
    entry.wholesaleValue = roundMoney(entry.wholesaleValue + wholesaleValue);

    formattedBatches.push({
      batchNumber: b.batchNumber,
      medicineSku: b.medicineSku ?? "",
      medicineName: b.medicineName ?? "Unknown",
      expiryDate: b.expiryDate.toISOString(),
      daysUntilExpiry,
      quantityAvailable: b.quantityAvailable,
      wholesaleValue,
      status
    });
  }

  return {
    nearExpiryDays,
    summary: {
      expiredBatchesCount,
      within30DaysCount,
      within60DaysCount,
      withinNearExpiryCount,
      expiredStockValue,
      nearExpiryStockValue
    },
    buckets: [...bucketStats.entries()].map(([bucket, stats]) => ({
      bucket,
      ...stats
    })),
    batches: formattedBatches.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry)
  };
}

export interface ReceivableInvoiceInput {
  documentType: InvoiceDocumentType;
  status: InvoiceStatus;
  balanceDue: number;
  dueDate: Date | null;
  issuedAt: Date;
  clientCode: string;
  pharmacyName: string;
}

export function buildReceivablesReport(
  invoices: ReceivableInvoiceInput[],
  now: Date = new Date()
): ReceivablesReportResponse {
  const open = invoices.filter(
    (inv) =>
      inv.documentType === "tax_invoice" &&
      (inv.status === "issued" || inv.status === "partially_paid") &&
      inv.balanceDue > 0
  );

  const buckets = {
    Current: { invoiceCount: 0, amount: 0 },
    "1-30 Days": { invoiceCount: 0, amount: 0 },
    "31-60 Days": { invoiceCount: 0, amount: 0 },
    "60+ Days": { invoiceCount: 0, amount: 0 }
  };

  const clientMap = new Map<
    string,
    { clientCode: string; pharmacyName: string; openInvoices: number; totalDue: number; maxDaysOverdue: number }
  >();

  let totalOutstanding = 0;

  for (const inv of open) {
    const refDate = inv.dueDate ?? inv.issuedAt;
    const daysOverdue = Math.max(0, Math.floor((now.getTime() - refDate.getTime()) / MS_PER_DAY));
    totalOutstanding = roundMoney(totalOutstanding + inv.balanceDue);

    let key: keyof typeof buckets = "Current";
    if (daysOverdue > 60) {
      key = "60+ Days";
    } else if (daysOverdue > 30) {
      key = "31-60 Days";
    } else if (daysOverdue >= 1) {
      key = "1-30 Days";
    }

    buckets[key].invoiceCount += 1;
    buckets[key].amount = roundMoney(buckets[key].amount + inv.balanceDue);

    const clientEntry = clientMap.get(inv.clientCode) ?? {
      clientCode: inv.clientCode,
      pharmacyName: inv.pharmacyName,
      openInvoices: 0,
      totalDue: 0,
      maxDaysOverdue: 0
    };
    clientEntry.openInvoices += 1;
    clientEntry.totalDue = roundMoney(clientEntry.totalDue + inv.balanceDue);
    clientEntry.maxDaysOverdue = Math.max(clientEntry.maxDaysOverdue, daysOverdue);
    clientMap.set(inv.clientCode, clientEntry);
  }

  return {
    summary: {
      totalOutstanding,
      unpaidInvoiceCount: open.length,
      currentNotOverdue: buckets.Current.amount,
      overdue1To30: buckets["1-30 Days"].amount,
      overdue31To60: buckets["31-60 Days"].amount,
      overdue60Plus: buckets["60+ Days"].amount
    },
    agingBuckets: Object.entries(buckets).map(([bucket, val]) => ({
      bucket,
      ...val
    })),
    clientBalances: [...clientMap.values()].sort((a, b) => b.totalDue - a.totalDue)
  };
}

export interface OrderReportInput {
  orderNumber: string;
  clientCode: string;
  pharmacyName: string;
  status: OrderStatus;
  itemCount: number;
  estimatedGrandTotal: number;
  createdAt: Date;
}

export function buildOrderHistoryReport(orders: OrderReportInput[]): OrderHistoryReportResponse {
  const byStatusMap = new Map<OrderStatus, { count: number; totalAmount: number }>();
  for (const s of ORDER_STATUSES) {
    byStatusMap.set(s, { count: 0, totalAmount: 0 });
  }

  let totalEstimatedValue = 0;
  for (const ord of orders) {
    totalEstimatedValue = roundMoney(totalEstimatedValue + ord.estimatedGrandTotal);
    const entry = byStatusMap.get(ord.status) ?? { count: 0, totalAmount: 0 };
    entry.count += 1;
    entry.totalAmount = roundMoney(entry.totalAmount + ord.estimatedGrandTotal);
    byStatusMap.set(ord.status, entry);
  }

  return {
    summary: {
      totalOrders: orders.length,
      totalEstimatedValue,
      byStatus: ORDER_STATUSES.map((status) => ({
        status,
        ...(byStatusMap.get(status) ?? { count: 0, totalAmount: 0 })
      }))
    },
    orders: orders.map((o) => ({
      orderNumber: o.orderNumber,
      clientCode: o.clientCode,
      pharmacyName: o.pharmacyName,
      status: o.status,
      itemCount: o.itemCount,
      estimatedGrandTotal: o.estimatedGrandTotal,
      createdAt: o.createdAt.toISOString()
    }))
  };
}

export function buildPortalSpendReport(
  orders: OrderReportInput[],
  invoices: SalesInvoiceInput[]
): PortalSpendReportResponse {
  const activeInvoices = invoices.filter(
    (inv) => inv.documentType === "tax_invoice" && inv.status !== "cancelled"
  );

  let totalInvoiced = 0;
  let totalPaid = 0;
  let totalBalanceDue = 0;
  const monthMap = new Map<string, { month: string; invoicedTotal: number; invoiceCount: number }>();

  for (const inv of activeInvoices) {
    totalInvoiced = roundMoney(totalInvoiced + inv.grandTotal);
    totalPaid = roundMoney(totalPaid + inv.amountPaid);
    totalBalanceDue = roundMoney(totalBalanceDue + inv.balanceDue);

    const month = inv.issuedAt.toISOString().slice(0, 7);
    const entry = monthMap.get(month) ?? { month, invoicedTotal: 0, invoiceCount: 0 };
    entry.invoicedTotal = roundMoney(entry.invoicedTotal + inv.grandTotal);
    entry.invoiceCount += 1;
    monthMap.set(month, entry);
  }

  return {
    summary: {
      totalOrders: orders.length,
      deliveredOrders: orders.filter((o) => o.status === "delivered").length,
      totalInvoiced,
      totalPaid,
      totalBalanceDue
    },
    monthlySpend: [...monthMap.values()].sort((a, b) => a.month.localeCompare(b.month)),
    recentOrders: orders.slice(0, 15).map((o) => ({
      orderNumber: o.orderNumber,
      status: o.status,
      estimatedGrandTotal: o.estimatedGrandTotal,
      createdAt: o.createdAt.toISOString()
    }))
  };
}

export function formatReportAsCsv(
  reportType: ReportType,
  payload:
    | SalesReportResponse
    | InventoryReportResponse
    | ExpiryReportResponse
    | ReceivablesReportResponse
    | OrderHistoryReportResponse
): string {
  switch (reportType) {
    case "sales":
      return Papa.unparse((payload as SalesReportResponse).dailyTrend);
    case "inventory":
      return Papa.unparse((payload as InventoryReportResponse).items);
    case "expiry":
      return Papa.unparse((payload as ExpiryReportResponse).batches);
    case "receivables":
      return Papa.unparse((payload as ReceivablesReportResponse).clientBalances);
    case "orders":
      return Papa.unparse((payload as OrderHistoryReportResponse).orders);
  }
}
