import { z } from "zod";
import type { BatchStatus, OrderStatus, StockStatus } from "../constants/domain.js";

export const REPORT_TYPES = [
  "sales",
  "inventory",
  "expiry",
  "receivables",
  "orders"
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const reportDateRangeQuerySchema = z.object({
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100)
});
export type ReportDateRangeQuery = z.infer<typeof reportDateRangeQuerySchema>;

export interface SalesReportResponse {
  summary: {
    invoiceCount: number;
    creditNoteCount: number;
    taxableSubtotal: number;
    cgstTotal: number;
    sgstTotal: number;
    igstTotal: number;
    totalTaxAmount: number;
    grandTotal: number;
    creditNotesTotal: number;
    netSales: number;
    totalCollected: number;
    totalOutstanding: number;
  };
  dailyTrend: Array<{
    date: string;
    taxableAmount: number;
    taxAmount: number;
    grandTotal: number;
    invoiceCount: number;
  }>;
  topMedicines: Array<{
    medicineSku: string;
    medicineName: string;
    quantity: number;
    taxableAmount: number;
    totalAmount: number;
  }>;
  topClients: Array<{
    clientCode: string;
    pharmacyName: string;
    invoiceCount: number;
    grandTotal: number;
    balanceDue: number;
  }>;
}

export interface InventoryReportResponse {
  summary: {
    totalMedicines: number;
    inStockCount: number;
    lowStockCount: number;
    outOfStockCount: number;
    totalSellableUnits: number;
    totalPurchaseValue: number;
    totalWholesaleValue: number;
    totalMrpValue: number;
  };
  stockDistribution: Array<{
    status: StockStatus;
    count: number;
  }>;
  items: Array<{
    sku: string;
    name: string;
    manufacturer: string;
    stockStatus: StockStatus;
    sellableQuantity: number;
    effectiveThreshold: number;
    purchaseValue: number;
    wholesaleValue: number;
  }>;
}

export interface ExpiryReportResponse {
  nearExpiryDays: number;
  summary: {
    expiredBatchesCount: number;
    within30DaysCount: number;
    within60DaysCount: number;
    withinNearExpiryCount: number;
    expiredStockValue: number;
    nearExpiryStockValue: number;
  };
  buckets: Array<{
    bucket: string;
    batchCount: number;
    units: number;
    wholesaleValue: number;
  }>;
  batches: Array<{
    batchNumber: string;
    medicineSku: string;
    medicineName: string;
    expiryDate: string;
    daysUntilExpiry: number;
    quantityAvailable: number;
    wholesaleValue: number;
    status: BatchStatus;
  }>;
}

export interface ReceivablesReportResponse {
  summary: {
    totalOutstanding: number;
    unpaidInvoiceCount: number;
    currentNotOverdue: number;
    overdue1To30: number;
    overdue31To60: number;
    overdue60Plus: number;
  };
  agingBuckets: Array<{
    bucket: string;
    invoiceCount: number;
    amount: number;
  }>;
  clientBalances: Array<{
    clientCode: string;
    pharmacyName: string;
    openInvoices: number;
    totalDue: number;
    maxDaysOverdue: number;
  }>;
}

export interface OrderHistoryReportResponse {
  summary: {
    totalOrders: number;
    totalEstimatedValue: number;
    byStatus: Array<{
      status: OrderStatus;
      count: number;
      totalAmount: number;
    }>;
  };
  orders: Array<{
    orderNumber: string;
    clientCode: string;
    pharmacyName: string;
    status: OrderStatus;
    itemCount: number;
    estimatedGrandTotal: number;
    createdAt: string;
  }>;
}

export interface PortalSpendReportResponse {
  summary: {
    totalOrders: number;
    deliveredOrders: number;
    totalInvoiced: number;
    totalPaid: number;
    totalBalanceDue: number;
  };
  monthlySpend: Array<{
    month: string;
    invoicedTotal: number;
    invoiceCount: number;
  }>;
  recentOrders: Array<{
    orderNumber: string;
    status: OrderStatus;
    estimatedGrandTotal: number;
    createdAt: string;
  }>;
}
