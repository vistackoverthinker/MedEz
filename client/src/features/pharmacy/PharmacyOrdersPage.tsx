import { useCallback, useEffect, useState } from "react";
import { ORDER_STATUSES, type OrderDetailView, type OrderSummaryView } from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

const STATUS_STYLE: Record<OrderSummaryView["status"], string> = {
  submitted: "bg-sky-50 text-sky-700",
  under_review: "bg-amber-50 text-amber-800",
  confirmed: "bg-teal-50 text-teal-700",
  dispatched: "bg-indigo-50 text-indigo-700",
  delivered: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-slate-100 text-slate-600",
  rejected: "bg-rose-50 text-rose-700"
};

export function PharmacyOrdersPage() {
  const [orders, setOrders] = useState<OrderSummaryView[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderDetailView | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (statusFilter) params.set("status", statusFilter);
      const res = await apiClient.get<{ items: OrderSummaryView[] }>(
        `/portal/orders?${params.toString()}`
      );
      setOrders(res.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load orders"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openDetail = async (id: string) => {
    try {
      const res = await apiClient.get<{ order: OrderDetailView }>(`/portal/orders/${id}`);
      setSelectedOrder(res.data.order);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load order detail"));
    }
  };

  const handleCancel = async (orderId: string) => {
    try {
      await apiClient.post(`/portal/orders/${orderId}/cancel`, {
        reason: "Cancelled by pharmacy client"
      });
      await loadOrders();
      await openDetail(orderId);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Unable to cancel order"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Your Orders</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track submitted requests, confirmed batch allocations, and dispatches.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No orders placed yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Est. Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{o.orderNumber}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(o.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{o.itemCount} items</td>
                  <td className="px-4 py-3 font-medium text-slate-900">₹{o.estimatedGrandTotal.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[o.status]}`}>
                      {o.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void openDetail(o.id)}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selectedOrder ? (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Order {selectedOrder.orderNumber}
              </h2>
              <p className="text-xs text-slate-500">
                Subtotal ₹{selectedOrder.subtotal.toFixed(2)} + GST ₹{selectedOrder.estimatedTaxTotal.toFixed(2)} ={" "}
                <strong className="text-slate-900">₹{selectedOrder.estimatedGrandTotal.toFixed(2)}</strong>
              </p>
            </div>
            {(selectedOrder.status === "submitted" || selectedOrder.status === "under_review") ? (
              <button
                type="button"
                onClick={() => void handleCancel(selectedOrder.id)}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                Cancel Order
              </button>
            ) : null}
          </div>

          {selectedOrder.distributorNotes ? (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <strong>Distributor note:</strong> {selectedOrder.distributorNotes}
            </p>
          ) : null}

          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2">Medicine</th>
                <th className="px-3 py-2">Req / Appr</th>
                <th className="px-3 py-2">Unit Rate</th>
                <th className="px-3 py-2">Line Total</th>
                <th className="px-3 py-2">Batch Allocations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {selectedOrder.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-900">{item.medicineName}</div>
                    <div className="text-slate-500">{item.medicineSku} · HSN {item.hsnCode} ({item.gstRate}%)</div>
                  </td>
                  <td className="px-3 py-2">
                    {item.requestedQuantity} / {item.approvedQuantity} {item.unit}
                  </td>
                  <td className="px-3 py-2">₹{item.unitPrice.toFixed(2)}</td>
                  <td className="px-3 py-2 font-medium">₹{item.lineSubtotal.toFixed(2)}</td>
                  <td className="px-3 py-2 text-slate-600">
                    {item.batchAllocations.length === 0
                      ? "Pending confirmation"
                      : item.batchAllocations
                          .map((b) => `${b.batchNumber} (${b.quantity})`)
                          .join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}
