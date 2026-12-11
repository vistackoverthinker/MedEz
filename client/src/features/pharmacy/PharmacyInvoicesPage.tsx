import { useCallback, useEffect, useState } from "react";
import type { InvoiceDetailView, InvoiceSummaryView } from "@medez/shared";
import { InvoiceDocumentView } from "../../components/InvoiceDocumentView";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

export function PharmacyInvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceSummaryView[]>([]);
  const [selected, setSelected] = useState<InvoiceDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<{ items: InvoiceSummaryView[] }>("/portal/invoices?limit=100");
      setInvoices(res.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load invoices"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const openDetail = async (id: string) => {
    try {
      const res = await apiClient.get<{ invoice: InvoiceDetailView }>(`/portal/invoices/${id}`);
      setSelected(res.data.invoice);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load invoice details"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-semibold text-slate-900">Your GST Invoices</h1>
        <p className="mt-1 text-sm text-slate-600">
          View itemized tax invoices, credit notes, download PDFs, and print copies.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 print:hidden">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white print:hidden">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading invoices...</p>
        ) : invoices.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No invoices issued yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Issued</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Balance Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{inv.orderNumber}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(inv.issuedAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">₹{inv.grandTotal.toFixed(2)}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">₹{inv.balanceDue.toFixed(2)}</td>
                  <td className="px-4 py-3 text-xs capitalize">{inv.status.replace("_", " ")}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void openDetail(inv.id)}
                      className="rounded-md border border-sky-600 px-2.5 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50"
                    >
                      Open Invoice
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected ? <InvoiceDocumentView invoice={selected} scope="portal" /> : null}
    </div>
  );
}
