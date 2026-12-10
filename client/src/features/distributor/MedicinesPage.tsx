import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { z } from "zod";
import {
  DOSAGE_FORMS,
  GST_RATES,
  MEDICINE_UNITS,
  medicineInputSchema,
  SCHEDULE_TYPES,
  STOCK_STATUSES,
  type MedicineInput,
  type MedicineInventorySummary
} from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

type MedicineFormValues = z.input<typeof medicineInputSchema>;

const EMPTY_FORM: MedicineFormValues = {
  sku: "",
  name: "",
  genericName: "",
  manufacturer: "",
  dosageForm: "Tablet",
  packSize: "10x10 Strips",
  unit: "strip",
  hsnCode: "3004",
  gstRate: 12,
  scheduleType: "H",
  lowStockThreshold: null,
  mrp: 0,
  defaultSalePrice: 0,
  requiresColdChain: false,
  isActive: true
};

const STOCK_BADGE: Record<MedicineInventorySummary["stockStatus"], string> = {
  in_stock: "bg-emerald-50 text-emerald-700",
  low_stock: "bg-amber-50 text-amber-700",
  out_of_stock: "bg-rose-50 text-rose-700"
};

export function MedicinesPage() {
  const [items, setItems] = useState<MedicineInventorySummary[]>([]);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<MedicineInventorySummary | null>(null);
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<MedicineFormValues, unknown, MedicineInput>({
    resolver: zodResolver(medicineInputSchema),
    defaultValues: EMPTY_FORM
  });

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (stockFilter) params.set("stockStatus", stockFilter);
      const res = await apiClient.get<{ items: MedicineInventorySummary[] }>(
        `/admin/medicines?${params.toString()}`
      );
      setItems(res.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load medicines"));
    } finally {
      setLoading(false);
    }
  }, [search, stockFilter]);

  useEffect(() => {
    void loadMedicines();
  }, [loadMedicines]);

  const openCreate = () => {
    setEditing(null);
    reset(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (med: MedicineInventorySummary) => {
    setEditing(med);
    reset({
      sku: med.sku,
      name: med.name,
      genericName: med.genericName,
      manufacturer: med.manufacturer,
      dosageForm: med.dosageForm,
      packSize: med.packSize,
      unit: med.unit,
      hsnCode: med.hsnCode,
      gstRate: med.gstRate,
      scheduleType: med.scheduleType,
      lowStockThreshold: med.lowStockThreshold,
      mrp: med.mrp,
      defaultSalePrice: med.defaultSalePrice,
      requiresColdChain: med.requiresColdChain,
      isActive: med.isActive
    });
    setShowForm(true);
  };

  const onSubmit = async (values: MedicineInput) => {
    setError(null);
    try {
      if (editing) {
        await apiClient.patch(`/admin/medicines/${editing.id}`, values);
      } else {
        await apiClient.post("/admin/medicines", values);
      }
      setShowForm(false);
      setEditing(null);
      reset(EMPTY_FORM);
      await loadMedicines();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to save medicine"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Medicine Catalogue</h1>
          <p className="mt-1 text-sm text-slate-600">
            Master SKU catalogue with HSN/GST rates, stock thresholds, and live batch rollup.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? setShowForm(false) : openCreate())}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          {showForm ? "Close Form" : "Add Medicine"}
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-3" noValidate>
          <div className="sm:col-span-3">
            <h2 className="text-base font-semibold text-slate-900">
              {editing ? `Edit ${editing.name}` : "New Medicine Master"}
            </h2>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">SKU</label>
            <input {...register("sku")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
            {errors.sku ? <p className="mt-1 text-xs text-rose-600">{errors.sku.message}</p> : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Brand / Medicine Name</label>
            <input {...register("name")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.name ? <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p> : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Generic / Salt Composition</label>
            <input {...register("genericName")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.genericName ? <p className="mt-1 text-xs text-rose-600">{errors.genericName.message}</p> : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Manufacturer</label>
            <input {...register("manufacturer")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.manufacturer ? <p className="mt-1 text-xs text-rose-600">{errors.manufacturer.message}</p> : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Dosage Form</label>
            <select {...register("dosageForm")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {DOSAGE_FORMS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Pack Size</label>
            <input {...register("packSize")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Unit</label>
            <select {...register("unit")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {MEDICINE_UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">HSN Code</label>
            <input {...register("hsnCode")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.hsnCode ? <p className="mt-1 text-xs text-rose-600">{errors.hsnCode.message}</p> : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">GST Rate (%)</label>
            <select {...register("gstRate", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {GST_RATES.map((rate) => (
                <option key={rate} value={rate}>{rate}%</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Schedule</label>
            <select {...register("scheduleType")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {SCHEDULE_TYPES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Default MRP (₹)</label>
            <input type="number" step="0.01" {...register("mrp", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Default Wholesale Price (₹)</label>
            <input type="number" step="0.01" {...register("defaultSalePrice", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex items-center gap-2 pt-5">
            <input id="coldChain" type="checkbox" {...register("requiresColdChain")} className="h-4 w-4 rounded border-slate-300" />
            <label htmlFor="coldChain" className="text-sm text-slate-700">Cold chain storage</label>
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {isSubmitting ? "Saving..." : editing ? "Save Changes" : "Create Medicine"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search SKU, brand, salt, manufacturer, HSN..."
          className="w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Stock States</option>
          {STOCK_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading medicines...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No medicines found.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Medicine / Salt</th>
                <th className="px-4 py-3">HSN / GST</th>
                <th className="px-4 py-3">Wholesale / MRP</th>
                <th className="px-4 py-3">Sellable Qty</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((med) => (
                <tr key={med.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{med.name}</div>
                    <div className="text-xs text-slate-500">
                      {med.sku} · {med.genericName} · {med.packSize}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>HSN {med.hsnCode}</div>
                    <div>{med.gstRate}% GST</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    <div className="font-medium">₹{med.defaultSalePrice.toFixed(2)}</div>
                    <div className="text-slate-400">MRP ₹{med.mrp.toFixed(2)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {med.totalSellable} {med.unit}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {med.activeBatchCount} batches
                      {med.nearExpiryBatchCount > 0 ? ` · ${med.nearExpiryBatchCount} near expiry` : ""}
                      {med.expiredBatchCount > 0 ? ` · ${med.expiredBatchCount} expired` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STOCK_BADGE[med.stockStatus]}`}>
                      {med.stockStatus.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Link
                        to={`/distributor/batches?medicineId=${med.id}`}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Batches
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEdit(med)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                    </div>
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
