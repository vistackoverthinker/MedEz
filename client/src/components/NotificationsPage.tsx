import { useCallback, useEffect, useState } from "react";
import type { NotificationItem } from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../lib/apiClient";

export function NotificationsPage({ scope }: { scope: "admin" | "portal" }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const basePath = scope === "admin" ? "/admin/notifications" : "/portal/notifications";

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<{ items: NotificationItem[]; unreadCount: number }>(
        `${basePath}?limit=50`
      );
      setItems(res.data.items);
      setUnreadCount(res.data.unreadCount);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load notifications"));
    } finally {
      setLoading(false);
    }
  }, [basePath]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id: string) => {
    try {
      await apiClient.patch(`${basePath}/${id}/read`);
      await loadNotifications();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to mark notification read"));
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Notifications</h1>
        <p className="mt-1 text-sm text-slate-600">{unreadCount} unread notifications</p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading notifications...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No notifications yet.</p>
        ) : (
          items.map((n) => (
            <div key={n.id} className={`flex items-start justify-between gap-4 p-4 ${n.isRead ? "" : "bg-sky-50/40"}`}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                  {!n.isRead ? (
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                      New
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              {!n.isRead ? (
                <button
                  type="button"
                  onClick={() => void markRead(n.id)}
                  className="shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Mark Read
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
