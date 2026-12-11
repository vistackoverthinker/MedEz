import { useCallback, useEffect, useState } from "react";
import {
  ORDER_STATUSES,
  type InvoiceDetailView,
  type OrderDetailView,
  type OrderSummaryView
} from "@medez/shared";
import { Link } from "react-router-dom";
import { WhatsAppShareButton } from "../../components/WhatsAppShareButton";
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

export function DistributorOrdersPage() {
  const [orders, setOrders] = useState<OrderSummaryView[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderDetailView | null>(null);
  const [approvedQtyMap, setApprovedQtyMap] = useState<Record<string, number>>({});
  const [distributorNote, setDistributorNote] = useState("");
  const [autoGenerateInvoice, setAutoGenerateInvoice] = useState(true);
  const [generatedInvoice, setGeneratedInvoice] = useState<InvoiceDetailView | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter) params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await apiClient.get<{ items: OrderSummaryView[] }>(
        `/admin/orders?${params.toString()}`
      );
      setOrders(res.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load orders"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openDetail = async (id: string, preserveGeneratedInvoice = false) => {
    try {
      const res = await apiClient.get<{ order: OrderDetailView }>(`/admin/orders/${id}`);
      const ord = res.data.order;
      setSelectedOrder(ord);
      if (!preserveGeneratedInvoice) {
        setGeneratedInvoice(null);
      }
      setDistributorNote(ord.distributorNotes ?? "");
      const qtyInit: Record<string, number> = {};
      for (const item of ord.items) {
        qtyInit[item.id] = item.approvedQuantity;
      }
      setApprovedQtyMap(qtyInit);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load order detail"));
    }
  };

  const runAction = async (fn: () => Promise<boolean | void>) => {
    if (!selectedOrder) return;
    setBusy(true);
    setError(null);
    try {
      const keepInvoice = await fn();
      await loadOrders();
      await openDetail(selectedOrder.id, Boolean(keepInvoice));
    } catch (err) {
      setError(extractApiErrorMessage(err, "Order action failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Order Review &amp; FEFO Dispatch</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review pharmacy order requests, reserve non-expired FEFO batches on confirmation, and deduct stock on dispatch.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order #, pharmacy name, client code..."
          className="w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Order Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No orders match your filter.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Pharmacy</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Est. Grand Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id} className={selectedOrder?.id === o.id ? "bg-teal-50/40" : ""}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{o.orderNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{o.pharmacyName}</div>
                    <div className="text-xs text-slate-500">{o.clientCode}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{o.itemCount}</td>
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
                      className="rounded-md border border-teal-600 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                    >
                      Manage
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
              <h2 className="text-lg font-semibold text-slate-900">
                {selectedOrder.orderNumber} — {selectedOrder.pharmacyName}
              </h2>
              <p className="text-xs text-slate-500">
                Status: <strong>{selectedOrder.status}</strong> · Subtotal ₹{selectedOrder.subtotal.toFixed(2)} + GST ₹
                {selectedOrder.estimatedTaxTotal.toFixed(2)} = ₹{selectedOrder.estimatedGrandTotal.toFixed(2)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="text-xs text-slate-500 hover:underline"
            >
              Close
            </button>
          </div>

          {selectedOrder.clientNotes ? (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <strong>Pharmacy note:</strong> {selectedOrder.clientNotes}
            </p>
          ) : null}

          {generatedInvoice ? (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-emerald-900">
                    Order Confirmed &amp; GST Invoice {generatedInvoice.invoiceNumber} Generated
                  </p>
                  <p className="text-xs text-emerald-800">
                    Grand Total: ₹{generatedInvoice.grandTotal.toFixed(2)} · Recipient:{" "}
                    {generatedInvoice.clientSnapshot.whatsappNumber ||
                      generatedInvoice.clientSnapshot.phone}
                  </p>
                </div>
                <Link
                  to="/distributor/invoices"
                  className="text-xs font-medium text-emerald-900 underline"
                >
                  View All Invoices
                </Link>
              </div>
              <WhatsAppShareButton
                whatsappShare={generatedInvoice.whatsappShare}
                label={`Send Invoice to WhatsApp (${generatedInvoice.whatsappShare.recipientPhone || "Share"})`}
              />
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2">Medicine</th>
                  <th className="px-3 py-2">Requested</th>
                  <th className="px-3 py-2">Approved Qty</th>
                  <th className="px-3 py-2">Unit Rate</th>
                  <th className="px-3 py-2">FEFO Batch Allocations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedOrder.items.map((item) => {
                  const canEditQty =
                    selectedOrder.status === "submitted" || selectedOrder.status === "under_review";
                  return (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">{item.medicineName}</div>
                        <div className="text-slate-500">{item.medicineSku} · GST {item.gstRate}%</div>
                      </td>
                      <td className="px-3 py-2">{item.requestedQuantity} {item.unit}</td>
                      <td className="px-3 py-2">
                        {canEditQty ? (
                          <input
                            type="number"
                            min={0}
                            max={item.requestedQuantity}
                            value={approvedQtyMap[item.id] ?? item.approvedQuantity}
                            onChange={(e) =>
                              setApprovedQtyMap((prev) => ({
                                ...prev,
                                [item.id]: Math.max(
                                  0,
                                  Math.min(item.requestedQuantity, Number(e.target.value) || 0)
                                )
                              }))
                            }
                            className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        ) : (
                          `${item.approvedQuantity} ${item.unit}`
                        )}
                      </td>
                      <td className="px-3 py-2">
                        ₹{item.unitPrice.toFixed(2)} {item.isCustomPrice ? "(Custom)" : ""}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {item.batchAllocations.length === 0
                          ? "Allocated on confirmation"
                          : item.batchAllocations
                              .map(
                                (b) =>
                                  `${b.batchNumber} × ${b.quantity} [${b.deducted ? "Deducted" : b.reserved ? "Reserved" : "Released"}]`
                              )
                              .join(", ")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Distributor Review / Dispatch Notes</label>
            <input
              type="text"
              value={distributorNote}
              onChange={(e) => setDistributorNote(e.target.value)}
              placeholder="Notes or rejection/cancellation reason..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedOrder.status === "submitted" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await apiClient.patch(`/admin/orders/${selectedOrder.id}/review`, {
                      action: "under_review",
                      distributorNotes: distributorNote
                    });
                  })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Mark Under Review
              </button>
            ) : null}

            {(selectedOrder.status === "submitted" || selectedOrder.status === "under_review") ? (
              <div className="flex w-full flex-wrap items-center gap-3 pb-1">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={autoGenerateInvoice}
                    onChange={(e) => setAutoGenerateInvoice(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Auto-generate GST Invoice &amp; prepare WhatsApp send on confirmation
                </label>
              </div>
            ) : null}

            {(selectedOrder.status === "submitted" || selectedOrder.status === "under_review") ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      const res = await apiClient.post<{
                        order: OrderDetailView;
                        generatedInvoice: InvoiceDetailView | null;
                      }>(`/admin/orders/${selectedOrder.id}/confirm`, {
                        distributorNotes: distributorNote,
                        autoGenerateInvoice,
                        approvedQuantities: selectedOrder.items.map((i) => ({
                          orderItemId: i.id,
                          approvedQuantity: approvedQtyMap[i.id] ?? i.approvedQuantity
                        }))
                      });
                      setGeneratedInvoice(res.data.generatedInvoice);
                      return true;
                    })
                  }
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  Confirm &amp; Reserve FEFO Stock
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      await apiClient.patch(`/admin/orders/${selectedOrder.id}/review`, {
                        action: "reject",
                        distributorNotes: distributorNote || "Order rejected by distributor"
                      });
                    })
                  }
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  Reject Order
                </button>
              </>
            ) : null}

            {selectedOrder.status === "confirmed" ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      await apiClient.post(`/admin/orders/${selectedOrder.id}/dispatch`);
                    })
                  }
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  Dispatch &amp; Deduct Stock
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      await apiClient.post(`/admin/orders/${selectedOrder.id}/cancel`, {
                        reason: distributorNote || "Cancelled after confirmation"
                      });
                    })
                  }
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  Cancel &amp; Release Stock
                </button>
              </>
            ) : null}

            {selectedOrder.status === "dispatched" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await apiClient.post(`/admin/orders/${selectedOrder.id}/deliver`);
                  })
                }
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Mark Delivered
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
