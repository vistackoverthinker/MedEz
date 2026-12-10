import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  companySettingsInputSchema,
  type CompanySettingsInput,
  type CompanySettingsResponse
} from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

type CompanySettingsFormValues = z.input<typeof companySettingsInputSchema>;

const DEFAULT_VALUES: CompanySettingsFormValues = {
  companyName: "",
  legalName: "",
  gstin: "",
  drugLicenseForm20B: "",
  drugLicenseForm21B: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "Gujarat",
  stateCode: "24",
  pincode: "",
  phone: "",
  email: "",
  invoicePrefix: "MEZ",
  creditNotePrefix: "MEZ-CN",
  defaultLowStockThreshold: 20,
  nearExpiryDays: 90,
  bankName: "",
  accountNumber: "",
  ifscCode: "",
  branch: "",
  termsAndConditions: ""
};

export function CompanySettingsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<CompanySettingsFormValues, unknown, CompanySettingsInput>({
    resolver: zodResolver(companySettingsInputSchema),
    defaultValues: DEFAULT_VALUES
  });

  useEffect(() => {
    let active = true;
    apiClient
      .get<{ settings: CompanySettingsResponse | null }>("/admin/settings")
      .then((res) => {
        if (!active) return;
        if (res.data.settings) {
          const { id: _id, updatedAt: _updatedAt, ...rest } = res.data.settings;
          reset(rest);
        }
      })
      .catch((err) => {
        if (active) setError(extractApiErrorMessage(err, "Failed to load company settings"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reset]);

  const onSubmit = async (values: CompanySettingsInput) => {
    setError(null);
    setSavedNotice(null);
    try {
      const res = await apiClient.put<{ settings: CompanySettingsResponse }>("/admin/settings", values);
      const { id: _id, updatedAt: _updatedAt, ...rest } = res.data.settings;
      reset(rest);
      setSavedNotice("Company & GST settings saved.");
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to save company settings"));
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading company settings...</p>;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Company &amp; GST Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure distributor legal identity, GSTIN, Drug License numbers, invoice prefixes, and stock alert defaults.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {savedNotice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {savedNotice}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 rounded-xl border border-slate-200 bg-white p-6" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Trade / Company Name</label>
            <input {...register("companyName")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.companyName ? <p className="mt-1 text-xs text-rose-600">{errors.companyName.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Registered Legal Name</label>
            <input {...register("legalName")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.legalName ? <p className="mt-1 text-xs text-rose-600">{errors.legalName.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">GSTIN (15-character)</label>
            <input {...register("gstin")} placeholder="24ABCDE1234F1Z5" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
            {errors.gstin ? <p className="mt-1 text-xs text-rose-600">{errors.gstin.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Official Email</label>
            <input type="email" {...register("email")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.email ? <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Drug License Form 20B</label>
            <input {...register("drugLicenseForm20B")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Drug License Form 21B</label>
            <input {...register("drugLicenseForm21B")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Phone</label>
            <input {...register("phone")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.phone ? <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Address Line 1</label>
            <input {...register("addressLine1")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.addressLine1 ? <p className="mt-1 text-xs text-rose-600">{errors.addressLine1.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">City</label>
            <input {...register("city")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.city ? <p className="mt-1 text-xs text-rose-600">{errors.city.message}</p> : null}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">State</label>
              <input {...register("state")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Code</label>
              <input {...register("stateCode")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {errors.stateCode ? <p className="mt-1 text-xs text-rose-600">{errors.stateCode.message}</p> : null}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Pincode</label>
              <input {...register("pincode")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {errors.pincode ? <p className="mt-1 text-xs text-rose-600">{errors.pincode.message}</p> : null}
            </div>
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Invoice Prefix</label>
            <input {...register("invoicePrefix")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Credit Note Prefix</label>
            <input {...register("creditNotePrefix")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Low Stock Threshold</label>
            <input type="number" {...register("defaultLowStockThreshold", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Near Expiry (Days)</label>
            <input type="number" {...register("nearExpiryDays", { valueAsNumber: true })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Bank Name</label>
            <input {...register("bankName")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Account Number</label>
            <input {...register("accountNumber")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">IFSC Code</label>
            <input {...register("ifscCode")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Branch</label>
            <input {...register("branch")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Invoice Terms &amp; Conditions</label>
          <textarea rows={3} {...register("termsAndConditions")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : "Save Settings"}
        </button>
      </form>
    </div>
  );
}
