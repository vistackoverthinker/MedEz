import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AuditLogItem, CompanySettingsResponse, HealthResponse, UserListItem } from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

interface InventoryStats {
  totalActiveMedicines: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  nearExpiryBatchCount: number;
  expiredBatchCount: number;
}

export function DistributorOverviewPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [settings, setSettings] = useState<CompanySettingsResponse | null>(null);
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [recentAudits, setRecentAudits] = useState<AuditLogItem[]>([]);
  const [invStats, setInvStats] = useState<InventoryStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get<HealthResponse>("/health"),
      apiClient.get<{ settings: CompanySettingsResponse | null }>("/admin/settings"),
      apiClient.get<{ users: UserListItem[] }>("/admin/users"),
      apiClient.get<{ items: AuditLogItem[] }>("/admin/audit-logs?limit=5"),
      apiClient.get<{ stats: InventoryStats }>("/admin/medicines/stats")
    ])
      .then(([hRes, sRes, uRes, aRes, mRes]) => {
        if (!active) return;
        setHealth(hRes.data);
        setSettings(sRes.data.settings);
        setUsers(uRes.data.users);
        setRecentAudits(aRes.data.items);
        setInvStats(mRes.data.stats);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(extractApiErrorMessage(err, "Failed to load dashboard overview"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-slate-500">Loading distributor overview...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Distributor Overview</h1>
        <p className="mt-1 text-sm text-slate-600">
          Inventory alerts, company GST profile, and access control summary.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Active Medicines</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {invStats?.totalActiveMedicines ?? 0}
          </p>
          <Link to="/distributor/medicines" className="mt-1 inline-block text-xs font-medium text-teal-700 hover:underline">
            View catalogue
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Low / Out of Stock</p>
          <p className="mt-2 text-2xl font-semibold text-amber-700">
            {invStats?.lowStockCount ?? 0} low · {invStats?.outOfStockCount ?? 0} out
          </p>
          <Link to="/distributor/medicines" className="mt-1 inline-block text-xs font-medium text-teal-700 hover:underline">
            Review stock levels
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Expiry Alerts</p>
          <p className="mt-2 text-2xl font-semibold text-rose-700">
            {invStats?.nearExpiryBatchCount ?? 0} near · {invStats?.expiredBatchCount ?? 0} expired
          </p>
          <Link to="/distributor/batches" className="mt-1 inline-block text-xs font-medium text-teal-700 hover:underline">
            Inspect batches
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">API &amp; Database</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            {health ? `${health.status.toUpperCase()} · ${health.database}` : "Unknown"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Company GST Profile</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            {settings ? settings.companyName : "Not configured"}
          </p>
          <Link to="/distributor/settings" className="mt-1 inline-block text-xs font-medium text-teal-700 hover:underline">
            {settings ? `State Code ${settings.stateCode} · Edit settings` : "Configure now"}
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Active Accounts</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            {users.filter((u) => u.isActive).length} / {users.length} users
          </p>
          <Link to="/distributor/users" className="mt-1 inline-block text-xs font-medium text-teal-700 hover:underline">
            Manage users
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Recent Audit Events</h2>
          <Link to="/distributor/audit-logs" className="text-xs font-medium text-teal-700 hover:underline">
            View all logs
          </Link>
        </div>

        {recentAudits.length === 0 ? (
          <p className="text-sm text-slate-500">No audit entries recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentAudits.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <span className="font-medium text-slate-900">{entry.action}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {entry.actorEmail ?? entry.actorRole} · {entry.entityType}
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
