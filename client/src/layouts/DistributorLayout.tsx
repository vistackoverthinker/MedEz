import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  FileSpreadsheet,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquarePlus,
  Package,
  Pill,
  ReceiptText,
  Settings,
  ShoppingBag,
  Store,
  Truck,
  Users,
  X
} from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { useAuthStore } from "../stores/authStore";

const navItems = [
  { to: "/distributor", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/distributor/orders", label: "Orders", icon: ShoppingBag, end: false },
  { to: "/distributor/invoices", label: "Invoices & GST", icon: ReceiptText, end: false },
  { to: "/distributor/requests", label: "Medicine Requests", icon: MessageSquarePlus, end: false },
  { to: "/distributor/medicines", label: "Medicines", icon: Package, end: false },
  { to: "/distributor/batches", label: "Batches & FEFO", icon: Layers, end: false },
  { to: "/distributor/suppliers", label: "Suppliers", icon: Truck, end: false },
  { to: "/distributor/movements", label: "Stock Movements", icon: ArrowLeftRight, end: false },
  { to: "/distributor/imports", label: "CSV Import", icon: FileSpreadsheet, end: false },
  { to: "/distributor/clients", label: "Clients & Pricing", icon: Store, end: false },
  { to: "/distributor/reports", label: "Reports & Analytics", icon: BarChart3, end: false },
  { to: "/distributor/notifications", label: "Notifications", icon: Bell, end: false },
  { to: "/distributor/settings", label: "Company & GST Settings", icon: Settings, end: false },
  { to: "/distributor/users", label: "Users & Access", icon: Users, end: false },
  { to: "/distributor/audit-logs", label: "Audit Logs", icon: ClipboardList, end: false },
  { to: "/distributor/security", label: "Account Security", icon: KeyRound, end: false }
];

export function DistributorLayout() {
  const navigate = useNavigate();
  const { user, clearSession } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {mobileOpen ? (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-20 bg-slate-900/40 print:hidden lg:hidden"
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex h-dvh w-64 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform print:hidden lg:sticky lg:top-0 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
          <Link to="/distributor" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Pill className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">MedEz Admin</p>
              <p className="text-[11px] text-slate-500">Distributor Workspace</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-teal-50 text-teal-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 print:hidden lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-xs font-medium text-slate-500">
            Role: Distributor Administrator
          </span>
        </header>

        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
