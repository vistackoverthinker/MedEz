import { useEffect, useState } from "react";
import type { AuthUser, ClientListItem } from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

interface PortalOverviewResponse {
  clientId: string;
  client: ClientListItem | null;
  user: AuthUser;
  distributorInfo: {
    companyName: string;
    legalName: string;
    gstin?: string;
    drugLicenseForm20B?: string;
    drugLicenseForm21B?: string;
    city: string;
    state: string;
    phone: string;
    email: string;
  } | null;
}

export function PharmacyOverviewPage() {
  const [data, setData] = useState<PortalOverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiClient
      .get<PortalOverviewResponse>("/portal/overview")
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(extractApiErrorMessage(err, "Failed to load portal overview"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-slate-500">Loading pharmacy portal...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {data?.client ? data.client.pharmacyName : "Pharmacy Account Overview"}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Client-isolated workspace for wholesale ordering and GST billing.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {data ? (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Pharmacy Profile &amp; Licensing</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Account Holder</dt>
                <dd className="font-medium text-slate-900">{data.user.name}</dd>
              </div>
              {data.client ? (
                <>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Client Code</dt>
                    <dd className="font-mono text-xs font-semibold text-slate-900">{data.client.clientCode}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Drug License</dt>
                    <dd className="text-slate-700">{data.client.drugLicenseNumber}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">GSTIN</dt>
                    <dd className="text-slate-700">{data.client.gstin || "Unregistered"}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Credit Limit / Terms</dt>
                    <dd className="text-slate-700">
                      ₹{data.client.creditLimit.toLocaleString()} · {data.client.paymentTermsDays} days
                    </dd>
                  </div>
                </>
              ) : (
                <div className="flex justify-between">
                  <dt className="text-slate-500">Client ID</dt>
                  <dd className="font-mono text-xs text-slate-700">{data.clientId}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Wholesale Distributor Details</h2>
            {data.distributorInfo ? (
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Company</dt>
                  <dd className="font-medium text-slate-900">{data.distributorInfo.companyName}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">GSTIN</dt>
                  <dd className="text-slate-700">{data.distributorInfo.gstin || "Pending setup"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Location</dt>
                  <dd className="text-slate-700">
                    {data.distributorInfo.city}, {data.distributorInfo.state}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Contact</dt>
                  <dd className="text-slate-700">{data.distributorInfo.phone}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Distributor profile has not been configured yet.</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
