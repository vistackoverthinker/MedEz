import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "react-router-dom";
import { z } from "zod";
import {
  adjustBatchStockSchema,
  BATCH_STATUSES,
  createBatchSchema,
  MANUAL_ADJUSTMENT_TYPES,
  type AdjustBatchStockInput,
  type BatchListItem,
  type CreateBatchInput,
  type MedicineInventorySummary,
  type SupplierResponse
} from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

type BatchFormValues = z.input<typeof createBatchSchema>;
type AdjustFormValues = z.input<typeof adjustBatchStockSchema>;

interface FefoPreviewSlice {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  unitSalePrice: number;
}

const BATCH_BADGE: Record<BatchListItem["status"], string> = {
  healthy: "bg-emerald-50 text-emerald-700",
  near_expiry: "bg-amber-50 text-amber-800",
  expired: "bg-rose-50 text-rose-700",
  depleted: "bg-slate-100 text-slate-600"
};

export function BatchesPage() {
  const [searchParams] = useSearchParams();
  const initialMedId = searchParams.get("medicineId") ?? "";

  const [batches, setBatches] = useState<BatchListItem[]>([]);
  const [medicines, setMedicines] = useState<MedicineInventorySummary[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [medicineFilter, setMedicineFilter] = useState(initialMedId);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [adjustingBatch, setAdjustingBatch] = useState<BatchListItem | null>(null);

  const [fefoMedId, setFefoMedId] = useState(initialMedId);
  const [fefoQty, setFefoQty] = useState(10);
  const [fefoResult, setFefoResult] = useState<{
    allocations: FefoPreviewSlice[];
    totalAllocated: number;
    shortfall: number;
  } | null>(null);

  const batchForm = useForm<BatchFormValues, unknown, CreateBatchInput>({
    resolver: zodResolver(createBatchSchema),
    defaultValues: {
      medicineId: initialMedId,
      supplierId: "",
      batchNumber: "",
      manufactureDate: "",
      expiryDate: "",
      quantityReceived: 10,
      purchasePrice: 0,
      mrp: 0,
      salePrice: 0,
      rackLocation: "",
      notes: ""
    }
  });

  const adjustForm = useForm<AdjustFormValues, unknown, AdjustBatchStockInput>({
    resolver: zodResolver(adjustBatchStockSchema),
    defaultValues: {
      adjustmentType: "adjustment_out",
      quantity: 1,
      reason: ""
    }
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter) params.set("status", statusFilter);
      if (medicineFilter) params.set("medicineId", medicineFilter);
      if (search.trim()) params.set("search", search.trim());

      const [bRes, mRes, sRes] = await Promise.all([
        apiClient.get<{ items: BatchListItem[] }>(`/admin/batches?${params.toString()}`),
        apiClient.get<{ items: MedicineInventorySummary[] }>("/admin/medicines?limit=500"),
        apiClient.get<{ suppliers: SupplierResponse[] }>("/admin/suppliers?includeInactive=false")
      ]);
      setBatches(bRes.data.items);
      setMedicines(mRes.data.items);
      setSuppliers(sRes.data.suppliers);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load batches"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, medicineFilter, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const onCreateBatch = async (values: CreateBatchInput) => {
    setError(null);
    try {
      await apiClient.post("/admin/batches", {
        ...values,
        supplierId: values.supplierId || null,
        manufactureDate: values.manufactureDate || null
      });
      setShowCreate(false);
      batchForm.reset();
      await loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to create batch"));
    }
  };

  const onAdjustStock = async (values: AdjustBatchStockInput) => {
    if (!adjustingBatch) return;
    setError(null);
    try {
      await apiClient.post(`/admin/batches/${adjustingBatch.id}/adjust`, values);
      setAdjustingBatch(null);
      adjustForm.reset();
      await loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to adjust stock"));
    }
  };

  const runFefoPreview = async () => {
    if (!fefoMedId || fefoQty < 1) return;
    setError(null);
    try {
      const res = await apiClient.get<{
        allocations: FefoPreviewSlice[];
        totalAllocated: number;
        shortfall: number;
      }>(`/admin/batches/fefo-preview?medicineId=${fefoMedId}&quantity=${fefoQty}`);
      setFefoResult(res.data);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to run FEFO preview"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Batches &amp; FEFO Inventory</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track batch expiry dates, purchase/sale rates, stock adjustments, and First-Expired-First-Out allocation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          {showCreate ? "Close Form" : "Receive Batch"}
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {showCreate ? (
        <form onSubmit={batchForm.handleSubmit(onCreateBatch)} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-3" noValidate>
          <div className="sm:col-span-3">
            <h2 className="text-base font-semibold text-slate-900">Receive New Batch Stock</h2>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Medicine</label>
            <select {...batchForm.register("medicineId")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select medicine...</option>
              {medicines.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.sku})</option>
              ))}
            </select>
            {batchForm.formState.errors.medicineId ? (
              <p className="mt-1 text-xs text-rose-600">{batchForm.formState.errors.medicineId.message}</p>
            ) : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Supplier (Optional)</label>
            <select {...batchForm.register("supplierId")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">None / Direct</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Batch Number</label>
            <input {...batchForm.register("batchNumber")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
            {batchForm.formState.errors.batchNumber ? (
              <p className="mt-1 text-xs text-rose-600">{batchForm.formState.errors.batchNumber.message}</p>
            ) : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Manufacture Date</label>
            <input type="date" {...batchForm.register("manufactureDate")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Expiry Date</label>
            <input type="date" {...batchForm.register("expiryDate")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {batchForm.formState.errors.expiryDate ? (
              <p className="mt-1 text-xs text-rose-600">{batchForm.formState.errors.expiryDate.message}</p>
            ) : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Quantity Received</label>
            <input type="number" {...batchForm.register("quantityReceived", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Purchase Price (₹)</label>
            <input type="number" step="0.01" {...batchForm.register("purchasePrice", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">MRP (₹)</label>
            <input type="number" step="0.01" {...batchForm.register("mrp", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Wholesale Sale Price (₹)</label>
            <input type="number" step="0.01" {...batchForm.register("salePrice", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={batchForm.formState.isSubmitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {batchForm.formState.isSubmitting ? "Receiving..." : "Receive Batch"}
            </button>
          </div>
        </form>
      ) : null}

      {adjustingBatch ? (
        <form onSubmit={adjustForm.handleSubmit(onAdjustStock)} className="grid gap-4 rounded-xl border border-amber-200 bg-amber-50/40 p-6 sm:grid-cols-3" noValidate>
          <div className="sm:col-span-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Adjust Stock — {adjustingBatch.medicineName} ({adjustingBatch.batchNumber})
            </h2>
            <button type="button" onClick={() => setAdjustingBatch(null)} className="text-xs font-medium text-slate-600 hover:underline">
              Cancel
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Adjustment Type</label>
            <select {...adjustForm.register("adjustmentType")} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              {MANUAL_ADJUSTMENT_TYPES.map((t) => (
                <option key={t} value={t}>{t.replace("_", " ")}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Quantity</label>
            <input type="number" {...adjustForm.register("quantity", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Reason (Mandatory Audit)</label>
            <input {...adjustForm.register("reason")} placeholder="Damaged strips / physical count" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
            {adjustForm.formState.errors.reason ? (
              <p className="mt-1 text-xs text-rose-600">{adjustForm.formState.errors.reason.message}</p>
            ) : null}
          </div>
          <div className="sm:col-span-3">
            <button type="submit" disabled={adjustForm.formState.isSubmitting} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
              Apply Adjustment
            </button>
          </div>
        </form>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">FEFO Allocation Simulator</h2>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-500">Medicine</label>
            <select
              value={fefoMedId}
              onChange={(e) => setFefoMedId(e.target.value)}
              className="mt-1 w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select medicine...</option>
              {medicines.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500">Requested Qty</label>
            <input
              type="number"
              min={1}
              value={fefoQty}
              onChange={(e) => setFefoQty(Number(e.target.value))}
              className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => void runFefoPreview()}
            className="rounded-lg border border-teal-600 px-4 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50"
          >
            Preview FEFO
          </button>
        </div>

        {fefoResult ? (
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <div className="font-medium">
              Allocated {fefoResult.totalAllocated} units · Shortfall {fefoResult.shortfall} units
            </div>
            {fefoResult.allocations.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {fefoResult.allocations.map((slice) => (
                  <li key={slice.batchId}>
                    Batch <span className="font-mono font-semibold">{slice.batchNumber}</span> ·{" "}
                    {slice.quantity} units · Exp {new Date(slice.expiryDate).toLocaleDateString()} @ ₹{slice.unitSalePrice}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search batch #, medicine, SKU..."
          className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={medicineFilter}
          onChange={(e) => setMedicineFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Medicines</option>
          {medicines.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Batch Statuses</option>
          {BATCH_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading batches...</p>
        ) : batches.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No batches found.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Batch / Medicine</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Available / Sellable</th>
                <th className="px-4 py-3">Buy / Sale / MRP</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3">
                    <div className="font-mono font-medium text-slate-900">{b.batchNumber}</div>
                    <div className="text-xs text-slate-500">{b.medicineName} ({b.medicineSku})</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    <div>{new Date(b.expiryDate).toLocaleDateString()}</div>
                    <div className="text-slate-400">
                      {b.daysUntilExpiry <= 0 ? "Expired" : `${b.daysUntilExpiry}d left`}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-semibold text-slate-900">
                      {b.quantityAvailable} avail / {b.sellableQuantity} sellable
                    </div>
                    <div className="text-slate-400">Received {b.quantityReceived}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    ₹{b.purchasePrice.toFixed(2)} / ₹{b.salePrice.toFixed(2)} / ₹{b.mrp.toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${BATCH_BADGE[b.status]}`}>
                      {b.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setAdjustingBatch(b)}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Adjust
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
