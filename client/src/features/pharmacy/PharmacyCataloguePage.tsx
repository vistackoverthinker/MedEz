import { useCallback, useEffect, useState } from "react";
import type { ClientCatalogueItem } from "@medez/shared";
import { ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";
import { useCartStore } from "../../stores/cartStore";

export function PharmacyCataloguePage() {
  const [items, setItems] = useState<ClientCatalogueItem[]>([]);
  const [search, setSearch] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [qtyInputs, setQtyInputs] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  const { items: cartItems, addItem } = useCartStore();

  const loadCatalogue = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (inStockOnly) params.set("inStockOnly", "true");

      const res = await apiClient.get<{ items: ClientCatalogueItem[] }>(
        `/portal/catalogue?${params.toString()}`
      );
      setItems(res.data.items);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load permitted catalogue"));
    } finally {
      setLoading(false);
    }
  }, [search, inStockOnly]);

  useEffect(() => {
    void loadCatalogue();
  }, [loadCatalogue]);

  const handleAdd = (med: ClientCatalogueItem) => {
    const qty = qtyInputs[med.id] ?? 1;
    addItem(med, qty);
    setAddedNotice(`Added ${qty} × ${med.name} to cart (stock is not reserved until order confirmation).`);
  };

  const totalCartUnits = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Medicine Catalogue</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse permitted wholesale medicines with your contracted pricing and live available stock.
          </p>
        </div>

        <Link
          to="/portal/cart"
          className="flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
        >
          <ShoppingCart className="h-4 w-4" />
          View Cart ({totalCartUnits})
        </Link>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {addedNotice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {addedNotice}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search medicine, salt, SKU, manufacturer..."
          className="w-80 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          In-stock items only
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading catalogue...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No medicines match your search.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Medicine / Salt</th>
                <th className="px-4 py-3">Pack &amp; GST</th>
                <th className="px-4 py-3">Your Wholesale Rate</th>
                <th className="px-4 py-3">Available Stock</th>
                <th className="px-4 py-3 text-right">Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((med) => (
                <tr key={med.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{med.name}</div>
                    <div className="text-xs text-slate-500">
                      {med.sku} · {med.genericName} · {med.manufacturer}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{med.packSize} ({med.unit})</div>
                    <div>HSN {med.hsnCode} · {med.gstRate}% GST</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">₹{med.unitPrice.toFixed(2)}</span>
                      {med.isCustomPrice ? (
                        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700">
                          Custom Rate
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs text-slate-400">MRP ₹{med.mrp.toFixed(2)}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {med.inStock ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                        {med.sellableQuantity} {med.unit}
                      </span>
                    ) : (
                      <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-medium text-rose-700">
                        Out of stock
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {!med.inStock ? (
                        <Link
                          to={`/portal/requests?medicineId=${med.id}&name=${encodeURIComponent(med.name)}&genericName=${encodeURIComponent(med.genericName)}&manufacturer=${encodeURIComponent(med.manufacturer)}`}
                          className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                        >
                          Request Restock
                        </Link>
                      ) : null}
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, med.sellableQuantity)}
                        disabled={!med.inStock}
                        value={qtyInputs[med.id] ?? 1}
                        onChange={(e) =>
                          setQtyInputs((prev) => ({
                            ...prev,
                            [med.id]: Math.max(1, Number(e.target.value) || 1)
                          }))
                        }
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs disabled:opacity-40"
                      />
                      <button
                        type="button"
                        disabled={!med.inStock}
                        onClick={() => handleAdd(med)}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Add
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
