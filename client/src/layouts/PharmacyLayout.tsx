import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { KeyRound, LayoutDashboard, LogOut, Pill } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { useAuthStore } from "../stores/authStore";

export function PharmacyLayout() {
  const navigate = useNavigate();
  const { user, clearSession } = useAuthStore();

  const handleLogout = async () => {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/portal" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white">
                <Pill className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold text-slate-900">MedEz Pharmacy Portal</span>
            </Link>

            <nav className="flex items-center gap-2">
              <NavLink
                to="/portal"
                end
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                    isActive ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                <LayoutDashboard className="h-4 w-4" />
                Overview
              </NavLink>
              <NavLink
                to="/portal/security"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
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
