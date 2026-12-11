import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  cancelInvoiceSchema,
  INVOICE_DOCUMENT_TYPES,
  INVOICE_STATUSES,
  PAYMENT_MODES,
  recordPaymentSchema,
  type CancelInvoiceInput,
  type InvoiceDetailView,
  type InvoiceSummaryView,
  type RecordPaymentInput
} from "@medez/shared";
import { InvoiceDocumentView } from "../../components/InvoiceDocumentView";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

type PaymentFormValues = z.input<typeof recordPaymentSchema>;
type CancelFormValues = z.input<typeof cancelInvoiceSchema>;

const INVOICE_BADGE: Record<InvoiceSummaryView["status"], string> = {
  issued: "bg-sky-50 text-sky-700",
  partially_paid: "bg-amber-50 text-amber-800",
  paid: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-rose-50 text-rose-700",
  credit_note: "bg-purple-50 text-purple-700"
};

export function DistributorInvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceSummaryView[]>([]);
  const [selected, setSelected] = useState<InvoiceDetailView | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [docTypeFilter, setDocTypeFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const paymentForm = useForm<PaymentFormValues, unknown, RecordPaymentInput>({
    resolver: zodResolver(recordPaymentSchema),
    defaultValues: {
      amount: 0,
      paymentMode: "neft_rtgs",
      referenceNumber: "",
      notes: ""
    }
  });

  const cancelForm = useForm<CancelFormValues, unknown, CancelInvoiceInput>({
    resolver: zodResolver(cancelInvoiceSchema),
    defaultValues: {
      reason: "",
      issueCreditNote: true
    }
  });

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter) params.set("status", statusFilter);
      if (docTypeFilter) params.set("documentType", docTypeFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await apiClient.get<{ items: InvoiceSummaryView[] }>(
        `/admin/invoices?${params.toString()}`
      );
      setInvoices(res.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load invoices"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, docTypeFilter, search]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const openDetail = async (id: string) => {
    try {
      const res = await apiClient.get<{ invoice: InvoiceDetailView }>(`/admin/invoices/${id}`);
      setSelected(res.data.invoice);
      paymentForm.reset({
        amount: res.data.invoice.balanceDue,
        paymentMode: "neft_rtgs",
        referenceNumber: "",
        notes: ""
      });
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load invoice details"));
    }
  };

  const onRecordPayment = async (values: RecordPaymentInput) => {
    if (!selected) return;
    setError(null);
    try {
      const res = await apiClient.post<{ invoice: InvoiceDetailView }>(
        `/admin/invoices/${selected.id}/payments`,
        values
      );
      setSelected(res.data.invoice);
      await loadInvoices();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to record payment"));
    }
  };

  const onCancelInvoice = async (values: CancelInvoiceInput) => {
    if (!selected) return;
    setError(null);
    try {
      const res = await apiClient.post<{ invoice: InvoiceDetailView }>(
        `/admin/invoices/${selected.id}/cancel`,
        values
      );
      setSelected(res.data.invoice);
      cancelForm.reset();
      await loadInvoices();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to cancel invoice"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-semibold text-slate-900">GST Invoices &amp; Payments</h1>
        <p className="mt-1 text-sm text-slate-600">
          Immutable tax invoices, credit notes, PDF exports, payments, and one-click WhatsApp delivery.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 print:hidden">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3 print:hidden">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search invoice #, order #, pharmacy..."
          className="w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={docTypeFilter}
          onChange={(e) => setDocTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Documents</option>
          {INVOICE_DOCUMENT_TYPES.map((t) => (
            <option key={t} value={t}>{t.replace("_", " ")}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          {INVOICE_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white print:hidden">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading invoices...</p>
        ) : invoices.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No invoices generated yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Invoice # / Order #</th>
                <th className="px-4 py-3">Pharmacy</th>
                <th className="px-4 py-3">Grand Total</th>
                <th className="px-4 py-3">Balance Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id} className={selected?.id === inv.id ? "bg-teal-50/40" : ""}>
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-semibold text-slate-900">{inv.invoiceNumber}</div>
                    <div className="text-xs text-slate-500">{inv.orderNumber}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{inv.clientSnapshot.pharmacyName}</div>
                    <div className="text-xs text-slate-500">{inv.clientSnapshot.clientCode}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">₹{inv.grandTotal.toFixed(2)}</td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-700">₹{inv.balanceDue.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${INVOICE_BADGE[inv.status]}`}>
                      {inv.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {inv.whatsappShare.whatsappUrl ? (
                        <a
                          href={inv.whatsappShare.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          WhatsApp
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void openDetail(inv.id)}
                        className="rounded-md border border-teal-600 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                      >
                        Inspect
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected ? (
        <div className="space-y-6">
          <InvoiceDocumentView invoice={selected} scope="admin" />

          {selected.documentType === "tax_invoice" && selected.status !== "cancelled" ? (
            <div className="grid gap-6 lg:grid-cols-2 print:hidden">
              {selected.balanceDue > 0 ? (
                <form
                  onSubmit={paymentForm.handleSubmit(onRecordPayment)}
                  className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
                  noValidate
                >
                  <h3 className="text-sm font-semibold text-slate-900">Record Payment</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Amount"
                      {...paymentForm.register("amount", { valueAsNumber: true })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <select
                      {...paymentForm.register("paymentMode")}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      {PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>{m.toUpperCase()}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="UTR / Cheque / Reference #"
                      {...paymentForm.register("referenceNumber")}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={paymentForm.formState.isSubmitting}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Record Payment
                  </button>
                </form>
              ) : null}

              <form
                onSubmit={cancelForm.handleSubmit(onCancelInvoice)}
                className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/40 p-5"
                noValidate
              >
                <h3 className="text-sm font-semibold text-slate-900">Cancel Invoice &amp; Issue Credit Note</h3>
                <input
                  type="text"
                  placeholder="Reason for cancellation..."
                  {...cancelForm.register("reason")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                {cancelForm.formState.errors.reason ? (
                  <p className="text-xs text-rose-600">{cancelForm.formState.errors.reason.message}</p>
                ) : null}
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" {...cancelForm.register("issueCreditNote")} className="h-4 w-4" />
                  Automatically issue GST Credit Note
                </label>
                <button
                  type="submit"
                  disabled={cancelForm.formState.isSubmitting}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
                >
                  Cancel Invoice
                </button>
              </form>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
