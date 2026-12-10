import { useEffect, useState } from "react";
import { MOVEMENT_TYPES, type InventoryMovementItem } from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

export function MovementsPage() {
  const [items, setItems] = useState<InventoryMovementItem[]>([]);
  const [movementType, setMovementType] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const limit = 30;

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (movementType) params.set("movementType", movementType);

    apiClient
      .get<{ items: InventoryMovementItem[]; total: number }>(`/admin/movements?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setItems(res.data.items);
        setTotal(res.data.total);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(extractApiErrorMessage(err, "Failed to load stock movements"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, movementType]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Inventory Movements</h1>
          <p className="mt-1 text-sm text-slate-600">
            Immutable stock ledger across purchases, orders, imports, and manual adjustments ({total} entries).
          </p>
        </div>

        <select
          value={movementType}
          onChange={(e) => {
            setPage(1);
            setMovementType(e.target.value);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Movement Types</option>
          {MOVEMENT_TYPES.map((t) => (
            <option key={t} value={t}>{t.replace("_", " ")}</option>
          ))}
        </select>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading stock movements...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No inventory movements recorded yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Medicine / Batch</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Delta</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Reason / Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(m.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{m.medicineName}</div>
                    <div className="font-mono text-xs text-slate-500">{m.batchNumber}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{m.movementType}</td>
                  <td className={`px-4 py-3 font-semibold ${m.quantityDelta >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{m.balanceAfter}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{m.reason}</div>
                    {m.actorEmail ? <div className="text-slate-400">{m.actorEmail}</div> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
