import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  clientInputSchema,
  clientPricingInputSchema,
  portalUserProvisionSchema,
  type ClientInput,
  type ClientListItem,
  type ClientPricingInput,
  type ClientPricingItem,
  type MedicineInventorySummary,
  type PortalUserProvisionInput,
  type UserListItem
} from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

type ClientFormValues = z.input<typeof clientInputSchema>;
type PricingFormValues = z.input<typeof clientPricingInputSchema>;
type PortalUserFormValues = z.input<typeof portalUserProvisionSchema>;

const EMPTY_CLIENT_FORM: ClientFormValues = {
  clientCode: "",
  pharmacyName: "",
  legalName: "",
  ownerName: "",
  phone: "",
  whatsappNumber: "",
  email: "",
  gstin: "",
  drugLicenseNumber: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "Gujarat",
  stateCode: "24",
  pincode: "",
  creditLimit: 0,
  paymentTermsDays: 30,
  notes: "",
  isActive: true
};

export function ClientsPage() {
  const [clients, setClients] = useState<ClientListItem[]>([]);
  const [medicines, setMedicines] = useState<MedicineInventorySummary[]>([]);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [withInitialUser, setWithInitialUser] = useState(true);
  const [initialUserName, setInitialUserName] = useState("");
  const [initialUserEmail, setInitialUserEmail] = useState("");
  const [initialUserPassword, setInitialUserPassword] = useState("");

  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    client: ClientListItem;
    users: UserListItem[];
    pricing: ClientPricingItem[];
  } | null>(null);

  const clientForm = useForm<ClientFormValues, unknown, ClientInput>({
    resolver: zodResolver(clientInputSchema),
    defaultValues: EMPTY_CLIENT_FORM
  });

  const pricingForm = useForm<PricingFormValues, unknown, ClientPricingInput>({
    resolver: zodResolver(clientPricingInputSchema),
    defaultValues: {
      medicineId: "",
      customPrice: 0,
      notes: "",
      isActive: true
    }
  });

  const portalUserForm = useForm<PortalUserFormValues, unknown, PortalUserProvisionInput>({
    resolver: zodResolver(portalUserProvisionSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phone: ""
    }
  });

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (activeFilter) params.set("isActive", activeFilter);

      const [cRes, mRes] = await Promise.all([
        apiClient.get<{ items: ClientListItem[] }>(`/admin/clients?${params.toString()}`),
        apiClient.get<{ items: MedicineInventorySummary[] }>("/admin/medicines?limit=500")
      ]);
      setClients(cRes.data.items);
      setMedicines(mRes.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load pharmacy clients"));
    } finally {
      setLoading(false);
    }
  }, [search, activeFilter]);

  const loadDetail = useCallback(async (clientId: string) => {
    try {
      const res = await apiClient.get<{
        client: ClientListItem;
        users: UserListItem[];
        pricing: ClientPricingItem[];
      }>(`/admin/clients/${clientId}`);
      setDetail(res.data);
      setSelectedClientId(clientId);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load client detail"));
    }
  }, []);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  const onCreateClient = async (values: ClientInput) => {
    setError(null);
    try {
      const payload = withInitialUser
        ? {
            ...values,
            initialUser: {
              name: initialUserName || values.ownerName,
              email: initialUserEmail || values.email,
              password: initialUserPassword,
              phone: values.phone
            }
          }
        : values;

      await apiClient.post("/admin/clients", payload);
      clientForm.reset(EMPTY_CLIENT_FORM);
      setInitialUserName("");
      setInitialUserEmail("");
      setInitialUserPassword("");
      setShowCreate(false);
      await loadClients();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to create pharmacy client"));
    }
  };

  const toggleStatus = async (client: ClientListItem) => {
    setError(null);
    try {
      await apiClient.patch(`/admin/clients/${client.id}/status`, { isActive: !client.isActive });
      await loadClients();
      if (selectedClientId === client.id) {
        await loadDetail(client.id);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to update client status"));
    }
  };

  const onUpsertPricing = async (values: ClientPricingInput) => {
    if (!selectedClientId) return;
    setError(null);
    try {
      await apiClient.put(`/admin/clients/${selectedClientId}/pricing`, values);
      pricingForm.reset({ medicineId: "", customPrice: 0, notes: "", isActive: true });
      await loadDetail(selectedClientId);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to save client pricing"));
    }
  };

  const onRemovePricing = async (medicineId: string) => {
    if (!selectedClientId) return;
    setError(null);
    try {
      await apiClient.delete(`/admin/clients/${selectedClientId}/pricing/${medicineId}`);
      await loadDetail(selectedClientId);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to remove pricing override"));
    }
  };

  const onAddPortalUser = async (values: PortalUserProvisionInput) => {
    if (!selectedClientId) return;
    setError(null);
    try {
      await apiClient.post(`/admin/clients/${selectedClientId}/users`, values);
      portalUserForm.reset({ name: "", email: "", password: "", phone: "" });
      await loadDetail(selectedClientId);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to create portal user"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Pharmacy Clients &amp; Pricing</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage retail pharmacy accounts, drug licenses, activation status, and client-specific wholesale rates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          {showCreate ? "Close Form" : "Add Pharmacy Client"}
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {showCreate ? (
        <form onSubmit={clientForm.handleSubmit(onCreateClient)} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6" noValidate>
          <h2 className="text-base font-semibold text-slate-900">Onboard Pharmacy Client</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Client Code</label>
              <input {...clientForm.register("clientCode")} placeholder="PH-001" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
              {clientForm.formState.errors.clientCode ? <p className="mt-1 text-xs text-rose-600">{clientForm.formState.errors.clientCode.message}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Pharmacy Name</label>
              <input {...clientForm.register("pharmacyName")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {clientForm.formState.errors.pharmacyName ? <p className="mt-1 text-xs text-rose-600">{clientForm.formState.errors.pharmacyName.message}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Owner / Contact Name</label>
              <input {...clientForm.register("ownerName")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {clientForm.formState.errors.ownerName ? <p className="mt-1 text-xs text-rose-600">{clientForm.formState.errors.ownerName.message}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone</label>
              <input {...clientForm.register("phone")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">WhatsApp Number</label>
              <input {...clientForm.register("whatsappNumber")} placeholder="+91..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Email</label>
              <input type="email" {...clientForm.register("email")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {clientForm.formState.errors.email ? <p className="mt-1 text-xs text-rose-600">{clientForm.formState.errors.email.message}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Drug License Number</label>
              <input {...clientForm.register("drugLicenseNumber")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {clientForm.formState.errors.drugLicenseNumber ? <p className="mt-1 text-xs text-rose-600">{clientForm.formState.errors.drugLicenseNumber.message}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">GSTIN (Optional)</label>
              <input {...clientForm.register("gstin")} placeholder="24ABCDE1234F1Z5" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
              {clientForm.formState.errors.gstin ? <p className="mt-1 text-xs text-rose-600">{clientForm.formState.errors.gstin.message}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Address Line 1</label>
              <input {...clientForm.register("addressLine1")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">City</label>
              <input {...clientForm.register("city")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">State</label>
                <input {...clientForm.register("state")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Code</label>
                <input {...clientForm.register("stateCode")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Pincode</label>
                <input {...clientForm.register("pincode")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Credit Limit (₹)</label>
                <input type="number" {...clientForm.register("creditLimit", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Terms (Days)</label>
                <input type="number" {...clientForm.register("paymentTermsDays", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={withInitialUser}
                onChange={(e) => setWithInitialUser(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Create initial Pharmacy Portal login user now
            </label>

            {withInitialUser ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={initialUserName}
                  onChange={(e) => setInitialUserName(e.target.value)}
                  placeholder="Portal user name (defaults to owner)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  value={initialUserEmail}
                  onChange={(e) => setInitialUserEmail(e.target.value)}
                  placeholder="Login email (defaults to client email)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  value={initialUserPassword}
                  onChange={(e) => setInitialUserPassword(e.target.value)}
                  placeholder="Initial password (min 8 chars)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={clientForm.formState.isSubmitting}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {clientForm.formState.isSubmitting ? "Creating..." : "Create Pharmacy Client"}
          </button>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search code, pharmacy name, city, GSTIN..."
          className="w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading clients...</p>
        ) : clients.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No pharmacy clients found.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Code / Pharmacy</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">GSTIN / Drug License</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clients.map((c) => (
                <tr key={c.id} className={selectedClientId === c.id ? "bg-teal-50/40" : ""}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{c.pharmacyName}</div>
                    <div className="text-xs text-slate-500">
                      {c.clientCode} · {c.ownerName} · {c.phone}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {c.city}, {c.state} ({c.stateCode})
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>GSTIN: {c.gstin || "Unregistered"}</div>
                    <div>DL: {c.drugLicenseNumber}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${c.isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      {c.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => void loadDetail(c.id)}
                        className="rounded-md border border-teal-600 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                      >
                        Pricing &amp; Users
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleStatus(c)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {c.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {detail ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Client-Specific Pricing — {detail.client.pharmacyName}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setDetail(null);
                  setSelectedClientId(null);
                }}
                className="text-xs text-slate-500 hover:underline"
              >
                Close
              </button>
            </div>

            <form onSubmit={pricingForm.handleSubmit(onUpsertPricing)} className="grid gap-3 sm:grid-cols-3" noValidate>
              <select {...pricingForm.register("medicineId")} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:col-span-2">
                <option value="">Select medicine to override...</option>
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.sku}) · Base ₹{m.defaultSalePrice.toFixed(2)}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Custom ₹"
                {...pricingForm.register("customPrice", { valueAsNumber: true })}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Optional pricing note (e.g. Q4 contract)"
                {...pricingForm.register("notes")}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:col-span-2"
              />
              <button
                type="submit"
                disabled={pricingForm.formState.isSubmitting}
                className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Save Rate
              </button>
            </form>

            {detail.pricing.length === 0 ? (
              <p className="text-xs text-slate-500">No custom overrides set (uses standard wholesale rates).</p>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2">Medicine</th>
                    <th className="px-3 py-2">Base</th>
                    <th className="px-3 py-2">Custom</th>
                    <th className="px-3 py-2 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.pricing.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">{p.medicineName}</div>
                        <div className="text-[11px] text-slate-500">{p.medicineSku}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-500">₹{p.defaultSalePrice.toFixed(2)}</td>
                      <td className="px-3 py-2 font-semibold text-teal-700">₹{p.customPrice.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => void onRemovePricing(p.medicineId)}
                          className="text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Linked Pharmacy Portal Users
            </h2>

            <form onSubmit={portalUserForm.handleSubmit(onAddPortalUser)} className="grid gap-3 sm:grid-cols-2" noValidate>
              <input {...portalUserForm.register("name")} placeholder="Contact Name" className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
              <input type="email" {...portalUserForm.register("email")} placeholder="Login Email" className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
              <input type="password" {...portalUserForm.register("password")} placeholder="Password (min 8 chars)" className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
              <button
                type="submit"
                disabled={portalUserForm.formState.isSubmitting}
                className="rounded-lg bg-teal-600 px-3 py-2 text-xs font-medium text-white hover:bg-teal-700"
              >
                Add Portal User
              </button>
            </form>

            {detail.users.length === 0 ? (
              <p className="text-xs text-slate-500">No portal login accounts linked yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {detail.users.map((u) => (
                  <li key={u.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <div className="font-medium text-slate-900">{u.name}</div>
                      <div className="text-slate-500">{u.email}</div>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 font-medium ${u.isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
