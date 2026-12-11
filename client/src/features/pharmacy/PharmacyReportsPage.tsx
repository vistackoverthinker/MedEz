import { useEffect, useState } from "react";
import type { PortalSpendReportResponse } from "@medez/shared";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

export function PharmacyReportsPage() {
  const [data, setData] = useState<PortalSpendReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .get<PortalSpendReportResponse>("/portal/reports/summary")
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(extractApiErrorMessage(err, "Failed to load pharmacy summary"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-slate-500">Loading your order &amp; billing summary...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Purchase &amp; Billing Summary</h1>
        <p className="mt-1 text-sm text-slate-600">
          Your pharmacy&apos;s order volume, GST invoicing totals, and outstanding balances.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Total Orders</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">
                {data.summary.totalOrders} ({data.summary.deliveredOrders} delivered)
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Total Invoiced</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">₹{data.summary.totalInvoiced.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Total Paid</p>
              <p className="mt-1 text-xl font-semibold text-emerald-700">₹{data.summary.totalPaid.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500 uppercase">Balance Due</p>
              <p className="mt-1 text-xl font-semibold text-rose-700">₹{data.summary.totalBalanceDue.toFixed(2)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Monthly Billed Purchases</h2>
            {data.monthlySpend.length === 0 ? (
              <p className="text-xs text-slate-500">No invoiced purchases yet.</p>
            ) : (
              <div className="h-64 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlySpend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value) => `₹${Number(value ?? 0).toFixed(2)}`} />
                    <Bar dataKey="invoicedTotal" name="Invoiced" fill="#0284c7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
