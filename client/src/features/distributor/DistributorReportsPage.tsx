import { useCallback, useEffect, useState } from "react";
import type {
  ExpiryReportResponse,
  InventoryReportResponse,
  OrderHistoryReportResponse,
  ReceivablesReportResponse,
  ReportType,
  SalesReportResponse
} from "@medez/shared";
import { Download } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

const TABS: Array<{ key: ReportType; label: string }> = [
  { key: "sales", label: "Sales & GST" },
  { key: "inventory", label: "Inventory Valuation" },
  { key: "expiry", label: "Expiry Risk" },
  { key: "receivables", label: "Outstanding Payments" },
  { key: "orders", label: "Order History" }
];

export function DistributorReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportType>("sales");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sales, setSales] = useState<SalesReportResponse | null>(null);
  const [inventory, setInventory] = useState<InventoryReportResponse | null>(null);
  const [expiry, setExpiry] = useState<ExpiryReportResponse | null>(null);
  const [receivables, setReceivables] = useState<ReceivablesReportResponse | null>(null);
  const [orders, setOrders] = useState<OrderHistoryReportResponse | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      const qs = params.toString() ? `?${params.toString()}` : "";

      if (activeTab === "sales") {
        const res = await apiClient.get<SalesReportResponse>(`/admin/reports/sales${qs}`);
        setSales(res.data);
      } else if (activeTab === "inventory") {
        const res = await apiClient.get<InventoryReportResponse>("/admin/reports/inventory");
        setInventory(res.data);
      } else if (activeTab === "expiry") {
        const res = await apiClient.get<ExpiryReportResponse>("/admin/reports/expiry");
        setExpiry(res.data);
      } else if (activeTab === "receivables") {
        const res = await apiClient.get<ReceivablesReportResponse>("/admin/reports/receivables");
        setReceivables(res.data);
      } else {
        const res = await apiClient.get<OrderHistoryReportResponse>(`/admin/reports/orders${qs}`);
        setOrders(res.data);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load report"));
    } finally {
      setLoading(false);
    }
  }, [activeTab, fromDate, toDate]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      const qs = params.toString() ? `?${params.toString()}` : "";

      const res = await apiClient.get<Blob>(`/admin/reports/${activeTab}/export.csv${qs}`, {
        responseType: "blob"
      });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `medez-${activeTab}-report.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to export CSV"));
    }
  };

  const supportsDateRange = activeTab === "sales" || activeTab === "orders";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Reports &amp; Analytics</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live operational analytics across GST sales, stock valuation, batch expiry, receivables aging, and orders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleExportCsv()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === tab.key
                  ? "bg-teal-600 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {supportsDateRange ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="text-slate-500">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            />
            <label className="text-slate-500">To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            />
          </div>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <p className="text-sm text-slate-500">Loading analytics...</p>
      ) : null}

      {!loading && activeTab === "sales" && sales ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Net Sales ({sales.summary.invoiceCount} inv)</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">₹{sales.summary.netSales.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Total GST Collected</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">₹{sales.summary.totalTaxAmount.toFixed(2)}</p>
              <p className="text-[11px] text-slate-500">
                CGST ₹{sales.summary.cgstTotal.toFixed(2)} · SGST ₹{sales.summary.sgstTotal.toFixed(2)} · IGST ₹{sales.summary.igstTotal.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Collected Payments</p>
              <p className="mt-1 text-xl font-semibold text-emerald-700">₹{sales.summary.totalCollected.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Credit Notes ({sales.summary.creditNoteCount})</p>
              <p className="mt-1 text-xl font-semibold text-rose-700">₹{sales.summary.creditNotesTotal.toFixed(2)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Daily Revenue Trend</h2>
            {sales.dailyTrend.length === 0 ? (
              <p className="text-xs text-slate-500">No invoices in selected period.</p>
            ) : (
              <div className="h-72 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sales.dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value) => `₹${Number(value ?? 0).toFixed(2)}`} />
                    <Area type="monotone" dataKey="grandTotal" name="Grand Total" stroke="#0d9488" fill="#99f6e4" />
                    <Area type="monotone" dataKey="taxAmount" name="GST" stroke="#0284c7" fill="#bae6fd" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Top Medicines</h2>
              {sales.topMedicines.length === 0 ? (
                <p className="text-xs text-slate-500">No line item data yet.</p>
              ) : (
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="text-slate-500 uppercase">
                    <tr>
                      <th className="py-2">Medicine</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Sales</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sales.topMedicines.map((m) => (
                      <tr key={m.medicineSku}>
                        <td className="py-2 font-medium text-slate-900">{m.medicineName}</td>
                        <td className="py-2 text-right">{m.quantity}</td>
                        <td className="py-2 text-right font-medium">₹{m.totalAmount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Top Pharmacy Clients</h2>
              {sales.topClients.length === 0 ? (
                <p className="text-xs text-slate-500">No client billing data yet.</p>
              ) : (
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="text-slate-500 uppercase">
                    <tr>
                      <th className="py-2">Pharmacy</th>
                      <th className="py-2 text-right">Invoices</th>
                      <th className="py-2 text-right">Billed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sales.topClients.map((c) => (
                      <tr key={c.clientCode}>
                        <td className="py-2 font-medium text-slate-900">{c.pharmacyName}</td>
                        <td className="py-2 text-right">{c.invoiceCount}</td>
                        <td className="py-2 text-right font-medium">₹{c.grandTotal.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {!loading && activeTab === "inventory" && inventory ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Sellable Units</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{inventory.summary.totalSellableUnits}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Purchase Cost Value</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">₹{inventory.summary.totalPurchaseValue.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Wholesale Value</p>
              <p className="mt-1 text-xl font-semibold text-teal-700">₹{inventory.summary.totalWholesaleValue.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Low / Out of Stock</p>
              <p className="mt-1 text-xl font-semibold text-amber-700">
                {inventory.summary.lowStockCount} / {inventory.summary.outOfStockCount}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Stock Status Distribution</h2>
            <div className="h-64 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inventory.stockDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Medicines" fill="#0d9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && activeTab === "expiry" && expiry ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Expired Batches</p>
              <p className="mt-1 text-xl font-semibold text-rose-700">{expiry.summary.expiredBatchesCount}</p>
              <p className="text-xs text-slate-500">₹{expiry.summary.expiredStockValue.toFixed(2)} value</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Within 30 Days</p>
              <p className="mt-1 text-xl font-semibold text-amber-700">{expiry.summary.within30DaysCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Near Expiry (&lt;={expiry.nearExpiryDays}d)</p>
              <p className="mt-1 text-xl font-semibold text-amber-700">{expiry.summary.withinNearExpiryCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Near-Expiry Value</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">₹{expiry.summary.nearExpiryStockValue.toFixed(2)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Expiry Horizon Buckets (Wholesale Value)</h2>
            <div className="h-64 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expiry.buckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => `₹${Number(value ?? 0).toFixed(2)}`} />
                  <Bar dataKey="wholesaleValue" name="Stock Value" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && activeTab === "receivables" && receivables ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Total Outstanding</p>
              <p className="mt-1 text-xl font-semibold text-rose-700">₹{receivables.summary.totalOutstanding.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Open Invoices</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{receivables.summary.unpaidInvoiceCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Current (Not Due)</p>
              <p className="mt-1 text-xl font-semibold text-emerald-700">₹{receivables.summary.currentNotOverdue.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Overdue 60+ Days</p>
              <p className="mt-1 text-xl font-semibold text-rose-700">₹{receivables.summary.overdue60Plus.toFixed(2)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Receivables Aging</h2>
            <div className="h-64 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={receivables.agingBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => `₹${Number(value ?? 0).toFixed(2)}`} />
                  <Bar dataKey="amount" name="Balance Due" fill="#e11d48" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && activeTab === "orders" && orders ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Total Orders</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{orders.summary.totalOrders}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Estimated Order Volume</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">₹{orders.summary.totalEstimatedValue.toFixed(2)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Orders by Status</h2>
            <div className="h-64 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={orders.summary.byStatus}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Orders" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
