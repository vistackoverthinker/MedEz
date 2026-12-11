import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  MEDICINE_REQUEST_STATUSES,
  respondMedicineRequestSchema,
  type MedicineRequestView,
  type RespondMedicineRequestInput
} from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

type RespondFormValues = z.input<typeof respondMedicineRequestSchema>;

const STATUS_BADGE: Record<MedicineRequestView["status"], string> = {
  pending: "bg-amber-50 text-amber-800",
  acknowledged: "bg-sky-50 text-sky-700",
  sourcing: "bg-indigo-50 text-indigo-700",
  available: "bg-emerald-50 text-emerald-700",
  unavailable: "bg-rose-50 text-rose-700",
  fulfilled: "bg-teal-50 text-teal-700"
};

export function DistributorRequestsPage() {
  const [items, setItems] = useState<MedicineRequestView[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<MedicineRequestView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<RespondFormValues, unknown, RespondMedicineRequestInput>({
    resolver: zodResolver(respondMedicineRequestSchema),
    defaultValues: {
      status: "sourcing",
      distributorResponse: "",
      expectedAvailabilityDate: "",
      quotedUnitPrice: ""
    }
  });

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter) params.set("status", statusFilter);
      const res = await apiClient.get<{ items: MedicineRequestView[] }>(
        `/admin/requests?${params.toString()}`
      );
      setItems(res.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load medicine requests"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const openRespond = (item: MedicineRequestView) => {
    setSelected(item);
    form.reset({
      status: item.status === "pending" ? "sourcing" : item.status,
      distributorResponse: item.distributorResponse || "",
      expectedAvailabilityDate: item.expectedAvailabilityDate
        ? item.expectedAvailabilityDate.slice(0, 10)
        : "",
      quotedUnitPrice: item.quotedUnitPrice ?? ""
    });
  };

  const onSubmit = async (values: RespondMedicineRequestInput) => {
    if (!selected) return;
    setError(null);
    try {
      await apiClient.patch(`/admin/requests/${selected.id}/respond`, {
        ...values,
        expectedAvailabilityDate: values.expectedAvailabilityDate || null
      });
      setSelected(null);
      await loadRequests();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to send response"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Unavailable Medicine Requests</h1>
          <p className="mt-1 text-sm text-slate-600">
            Respond to pharmacy procurement requests with availability dates and quoted wholesale prices.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          {MEDICINE_REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {selected ? (
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 rounded-xl border border-teal-200 bg-white p-6 sm:grid-cols-3" noValidate>
          <div className="sm:col-span-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Respond to {selected.requestNumber} — {selected.requestedMedicineName} ({selected.pharmacyName})
            </h2>
            <button type="button" onClick={() => setSelected(null)} className="text-xs text-slate-500 hover:underline">
              Cancel
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Status</label>
            <select {...form.register("status")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {MEDICINE_REQUEST_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Expected Availability</label>
            <input type="date" {...form.register("expectedAvailabilityDate")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Quoted Rate (₹, optional)</label>
            <input type="number" step="0.01" {...form.register("quotedUnitPrice")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-slate-700">Distributor Response</label>
            <input {...form.register("distributorResponse")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {form.formState.errors.distributorResponse ? (
              <p className="mt-1 text-xs text-rose-600">{form.formState.errors.distributorResponse.message}</p>
            ) : null}
          </div>
          <div className="sm:col-span-3">
            <button type="submit" disabled={form.formState.isSubmitting} className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700">
              {form.formState.isSubmitting ? "Saving..." : "Send Response"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading requests...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No medicine requests found.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Request # / Pharmacy</th>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Qty / Urgency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-semibold text-slate-900">{r.requestNumber}</div>
                    <div className="text-xs text-slate-500">{r.pharmacyName} ({r.clientCode})</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{r.requestedMedicineName}</div>
                    <div className="text-xs text-slate-500">{r.genericName || r.manufacturer || "—"}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {r.requestedQuantity} · <span className="uppercase">{r.urgency}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[r.status]}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openRespond(r)}
                      className="rounded-md border border-teal-600 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                    >
                      Respond
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
