import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "react-router-dom";
import { z } from "zod";
import {
  createMedicineRequestSchema,
  MEDICINE_REQUEST_URGENCIES,
  type CreateMedicineRequestInput,
  type MedicineRequestView
} from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

type RequestFormValues = z.input<typeof createMedicineRequestSchema>;

const STATUS_BADGE: Record<MedicineRequestView["status"], string> = {
  pending: "bg-amber-50 text-amber-800",
  acknowledged: "bg-sky-50 text-sky-700",
  sourcing: "bg-indigo-50 text-indigo-700",
  available: "bg-emerald-50 text-emerald-700",
  unavailable: "bg-rose-50 text-rose-700",
  fulfilled: "bg-teal-50 text-teal-700"
};

export function PharmacyRequestsPage() {
  const [searchParams] = useSearchParams();
  const prefillMedId = searchParams.get("medicineId") ?? "";
  const prefillName = searchParams.get("name") ?? "";
  const prefillGeneric = searchParams.get("genericName") ?? "";
  const prefillMfg = searchParams.get("manufacturer") ?? "";

  const [items, setItems] = useState<MedicineRequestView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<RequestFormValues, unknown, CreateMedicineRequestInput>({
    resolver: zodResolver(createMedicineRequestSchema),
    defaultValues: {
      medicineId: prefillMedId || null,
      requestedMedicineName: prefillName,
      genericName: prefillGeneric,
      manufacturer: prefillMfg,
      packSize: "",
      requestedQuantity: 10,
      urgency: "normal",
      notes: ""
    }
  });

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<{ items: MedicineRequestView[] }>("/portal/requests");
      setItems(res.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load requests"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const onSubmit = async (values: CreateMedicineRequestInput) => {
    setError(null);
    setNotice(null);
    try {
      await apiClient.post("/portal/requests", values);
      reset({
        medicineId: null,
        requestedMedicineName: "",
        genericName: "",
        manufacturer: "",
        packSize: "",
        requestedQuantity: 10,
        urgency: "normal",
        notes: ""
      });
      setNotice("Medicine availability request submitted to the distributor.");
      await loadRequests();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to submit request"));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Unavailable Medicine Requests</h1>
        <p className="mt-1 text-sm text-slate-600">
          Request out-of-stock or unlisted medicines and track distributor sourcing updates.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-3" noValidate>
        <div className="sm:col-span-3">
          <h2 className="text-base font-semibold text-slate-900">Submit New Request</h2>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Medicine Name</label>
          <input {...register("requestedMedicineName")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          {errors.requestedMedicineName ? (
            <p className="mt-1 text-xs text-rose-600">{errors.requestedMedicineName.message}</p>
          ) : null}
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Generic / Salt (Optional)</label>
          <input {...register("genericName")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Manufacturer (Optional)</label>
          <input {...register("manufacturer")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Pack Size</label>
          <input {...register("packSize")} placeholder="10x10 Strips" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Requested Quantity</label>
          <input type="number" {...register("requestedQuantity", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Urgency</label>
          <select {...register("urgency")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {MEDICINE_REQUEST_URGENCIES.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-slate-700">Notes (Optional)</label>
          <input {...register("notes")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {isSubmitting ? "Submitting..." : "Submit Request"}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading your requests...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No unavailable medicine requests submitted yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Request #</th>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Qty / Urgency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Distributor Response</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{r.requestNumber}</td>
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
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{r.distributorResponse || "Awaiting distributor review"}</div>
                    {r.quotedUnitPrice !== null ? (
                      <div className="text-teal-700">Quoted ₹{r.quotedUnitPrice.toFixed(2)}</div>
                    ) : null}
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
