import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { BarChart3, Bell, ClipboardList, KeyRound, LayoutDashboard, LogOut, MessageSquarePlus, PackageSearch, Pill, ReceiptText, ShoppingCart } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { useAuthStore } from "../stores/authStore";
import { useCartStore } from "../stores/cartStore";

export function PharmacyLayout() {
  const navigate = useNavigate();
  const { user, clearSession } = useAuthStore();
  const { items: cartItems, clearCart } = useCartStore();
  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  const handleLogout = async () => {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      clearCart();
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/portal" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white">
                <Pill className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold text-slate-900">MedEz Pharmacy Portal</span>
            </Link>

            <nav className="flex flex-wrap items-center gap-1.5">
              <NavLink
                to="/portal"
                end
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <LayoutDashboard className="h-4 w-4" />
                Overview
              </NavLink>
              <NavLink
                to="/portal/catalogue"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <PackageSearch className="h-4 w-4" />
                Catalogue
              </NavLink>
              <NavLink
                to="/portal/cart"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <ShoppingCart className="h-4 w-4" />
                Cart ({cartCount})
              </NavLink>
              <NavLink
                to="/portal/orders"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <ClipboardList className="h-4 w-4" />
                Orders
              </NavLink>
              <NavLink
                to="/portal/invoices"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <ReceiptText className="h-4 w-4" />
                Invoices
              </NavLink>
              <NavLink
                to="/portal/requests"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <MessageSquarePlus className="h-4 w-4" />
                Requests
              </NavLink>
              <NavLink
                to="/portal/reports"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <BarChart3 className="h-4 w-4" />
                Summary
              </NavLink>
              <NavLink
                to="/portal/notifications"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <Bell className="h-4 w-4" />
                Notifications
              </NavLink>
              <NavLink
                to="/portal/security"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <KeyRound className="h-4 w-4" />
                Security
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-slate-500 sm:inline">{user?.email}</span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
