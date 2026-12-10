import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supplierInputSchema, type SupplierInput, type SupplierResponse } from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

type SupplierFormValues = z.input<typeof supplierInputSchema>;

export function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<SupplierFormValues, unknown, SupplierInput>({
    resolver: zodResolver(supplierInputSchema),
    defaultValues: {
      name: "",
      gstin: "",
      drugLicenseNumber: "",
      contactPerson: "",
      phone: "",
      email: "",
      city: "",
      state: "Gujarat",
      stateCode: "24",
      isActive: true
    }
  });

  const loadSuppliers = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<{ suppliers: SupplierResponse[] }>("/admin/suppliers");
      setSuppliers(res.data.suppliers);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load suppliers"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSuppliers();
  }, []);

  const onCreate = async (values: SupplierInput) => {
    setError(null);
    try {
      await apiClient.post("/admin/suppliers", values);
      reset();
      setShowForm(false);
      await loadSuppliers();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to create supplier"));
    }
  };

  const toggleActive = async (sup: SupplierResponse) => {
    setError(null);
    try {
      await apiClient.patch(`/admin/suppliers/${sup.id}`, { isActive: !sup.isActive });
      await loadSuppliers();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to update supplier"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Suppliers</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pharmaceutical manufacturers and stockist suppliers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          {showForm ? "Close" : "Add Supplier"}
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={handleSubmit(onCreate)} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2" noValidate>
          <div>
            <label className="block text-xs font-medium text-slate-700">Supplier Name</label>
            <input {...register("name")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.name ? <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p> : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Phone</label>
            <input {...register("phone")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.phone ? <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p> : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">GSTIN</label>
            <input {...register("gstin")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
            {errors.gstin ? <p className="mt-1 text-xs text-rose-600">{errors.gstin.message}</p> : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">City</label>
            <input {...register("city")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" disabled={isSubmitting} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
              {isSubmitting ? "Saving..." : "Save Supplier"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading suppliers...</p>
        ) : suppliers.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No suppliers added yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">GSTIN</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.phone}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.gstin || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {s.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleActive(s)}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {s.isActive ? "Deactivate" : "Activate"}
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
