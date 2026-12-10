import { Navigate, Outlet } from "react-router-dom";
import type { UserRole } from "@medez/shared";
import { useAuthStore } from "../stores/authStore";

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isHydrating } = useAuthStore();

  if (isHydrating) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const fallback = user.role === "distributor_admin" ? "/distributor" : "/portal";
    return <Navigate to={fallback} replace />;
  }

  return <Outlet />;
}
