import { useEffect, useState } from "react";
import { calculateGstBreakdown, GUJARAT_STATE_CODE, type OrderDetailView } from "@medez/shared";
import { Link, useNavigate } from "react-router-dom";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";
import { useCartStore } from "../../stores/cartStore";

export function PharmacyCartPage() {
  const navigate = useNavigate();
  const { items, updateQuantity, removeItem, clearCart } = useCartStore();
  const [clientNotes, setClientNotes] = useState("");
  const [supplierStateCode, setSupplierStateCode] = useState(GUJARAT_STATE_CODE);
  const [buyerStateCode, setBuyerStateCode] = useState(GUJARAT_STATE_CODE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<{
        client: { stateCode?: string } | null;
        distributorInfo: { stateCode?: string } | null;
      }>("/portal/overview")
      .then((res) => {
        if (res.data.distributorInfo?.stateCode) {
          setSupplierStateCode(res.data.distributorInfo.stateCode);
        }
        if (res.data.client?.stateCode) {
          setBuyerStateCode(res.data.client.stateCode);
        }
      })
      .catch(() => {
        // Fallback to Gujarat state code
      });
  }, []);

  let subtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  for (const item of items) {
    const lineTaxable = item.unitPrice * item.quantity;
    const gst = calculateGstBreakdown({
      taxableAmount: lineTaxable,
      gstRate: item.gstRate,
      supplierStateCode,
      buyerStateCode
    });
    subtotal += gst.taxableAmount;
    cgstTotal += gst.cgstAmount;
    sgstTotal += gst.sgstAmount;
    igstTotal += gst.igstAmount;
  }

  const grandTotal = subtotal + cgstTotal + sgstTotal + igstTotal;

  const handleSubmitOrder = async () => {
    if (items.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post<{ order: OrderDetailView }>("/portal/orders", {
        items: items.map((i) => ({
          medicineId: i.medicineId,
          quantity: i.quantity
        })),
        clientNotes
      });
      clearCart();
      navigate("/portal/orders", { replace: true });
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to submit order"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Order Cart</h1>
          <p className="mt-1 text-sm text-slate-600">
            Cart items do not reserve or deduct distributor inventory until the distributor confirms your order.
          </p>
        </div>
        <Link to="/portal/catalogue" className="text-sm font-medium text-sky-700 hover:underline">
          Continue browsing catalogue
        </Link>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">Your cart is currently empty.</p>
          <Link
            to="/portal/catalogue"
            className="mt-4 inline-block rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            Browse Medicines
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-2">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Rate</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Taxable</th>
                  <th className="px-4 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.medicineId}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{item.name}</div>
                      <div className="text-xs text-slate-500">
                        {item.sku} · {item.packSize} · GST {item.gstRate}%
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      ₹{item.unitPrice.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min={1}
                        max={item.maxAvailable}
                        value={item.quantity}
                        onChange={(e) =>
                          updateQuantity(item.medicineId, Number(e.target.value) || 1)
                        }
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      ₹{(item.unitPrice * item.quantity).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeItem(item.medicineId)}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Order Summary (Estimated GST)</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Taxable Subtotal</dt>
                <dd className="font-medium">₹{subtotal.toFixed(2)}</dd>
              </div>
              {supplierStateCode === buyerStateCode ? (
                <>
                  <div className="flex justify-between text-xs text-slate-600">
                    <dt>CGST</dt>
                    <dd>₹{cgstTotal.toFixed(2)}</dd>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600">
                    <dt>SGST</dt>
                    <dd>₹{sgstTotal.toFixed(2)}</dd>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-xs text-slate-600">
                  <dt>IGST</dt>
                  <dd>₹{igstTotal.toFixed(2)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-semibold text-slate-900">
                <dt>Estimated Total</dt>
                <dd>₹{grandTotal.toFixed(2)}</dd>
              </div>
            </dl>

            <div>
              <label className="block text-xs font-medium text-slate-700">Order Notes (Optional)</label>
              <textarea
                rows={3}
                value={clientNotes}
                onChange={(e) => setClientNotes(e.target.value)}
                placeholder="Urgent delivery / preferred transport instructions..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitOrder()}
              className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
            >
              {submitting ? "Submitting Order..." : "Submit Order Request"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
