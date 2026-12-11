import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { NotificationsPage } from "./components/NotificationsPage";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { ChangePasswordCard } from "./features/auth/ChangePasswordCard";
import { LoginPage } from "./features/auth/LoginPage";
import { DistributorLayout } from "./layouts/DistributorLayout";
import { PharmacyLayout } from "./layouts/PharmacyLayout";
import { useAuthStore } from "./stores/authStore";

const AuditLogsPage = lazy(() =>
  import("./features/distributor/AuditLogsPage").then((m) => ({ default: m.AuditLogsPage }))
);
const BatchesPage = lazy(() =>
  import("./features/distributor/BatchesPage").then((m) => ({ default: m.BatchesPage }))
);
const ClientsPage = lazy(() =>
  import("./features/distributor/ClientsPage").then((m) => ({ default: m.ClientsPage }))
);
const CompanySettingsPage = lazy(() =>
  import("./features/distributor/CompanySettingsPage").then((m) => ({
    default: m.CompanySettingsPage
  }))
);
const CsvImportPage = lazy(() =>
  import("./features/distributor/CsvImportPage").then((m) => ({ default: m.CsvImportPage }))
);
const DistributorInvoicesPage = lazy(() =>
  import("./features/distributor/DistributorInvoicesPage").then((m) => ({
    default: m.DistributorInvoicesPage
  }))
);
const DistributorOrdersPage = lazy(() =>
  import("./features/distributor/DistributorOrdersPage").then((m) => ({
    default: m.DistributorOrdersPage
  }))
);
const DistributorOverviewPage = lazy(() =>
  import("./features/distributor/DistributorOverviewPage").then((m) => ({
    default: m.DistributorOverviewPage
  }))
);
const DistributorReportsPage = lazy(() =>
  import("./features/distributor/DistributorReportsPage").then((m) => ({
    default: m.DistributorReportsPage
  }))
);
const DistributorRequestsPage = lazy(() =>
  import("./features/distributor/DistributorRequestsPage").then((m) => ({
    default: m.DistributorRequestsPage
  }))
);
const MedicinesPage = lazy(() =>
  import("./features/distributor/MedicinesPage").then((m) => ({ default: m.MedicinesPage }))
);
const MovementsPage = lazy(() =>
  import("./features/distributor/MovementsPage").then((m) => ({ default: m.MovementsPage }))
);
const SuppliersPage = lazy(() =>
  import("./features/distributor/SuppliersPage").then((m) => ({ default: m.SuppliersPage }))
);
const UsersManagementPage = lazy(() =>
  import("./features/distributor/UsersManagementPage").then((m) => ({
    default: m.UsersManagementPage
  }))
);

const PharmacyCartPage = lazy(() =>
  import("./features/pharmacy/PharmacyCartPage").then((m) => ({ default: m.PharmacyCartPage }))
);
const PharmacyCataloguePage = lazy(() =>
  import("./features/pharmacy/PharmacyCataloguePage").then((m) => ({
    default: m.PharmacyCataloguePage
  }))
);
const PharmacyInvoicesPage = lazy(() =>
  import("./features/pharmacy/PharmacyInvoicesPage").then((m) => ({
    default: m.PharmacyInvoicesPage
  }))
);
const PharmacyOrdersPage = lazy(() =>
  import("./features/pharmacy/PharmacyOrdersPage").then((m) => ({ default: m.PharmacyOrdersPage }))
);
const PharmacyOverviewPage = lazy(() =>
  import("./features/pharmacy/PharmacyOverviewPage").then((m) => ({
    default: m.PharmacyOverviewPage
  }))
);
const PharmacyReportsPage = lazy(() =>
  import("./features/pharmacy/PharmacyReportsPage").then((m) => ({
    default: m.PharmacyReportsPage
  }))
);
const PharmacyRequestsPage = lazy(() =>
  import("./features/pharmacy/PharmacyRequestsPage").then((m) => ({
    default: m.PharmacyRequestsPage
  }))
);

function RootRedirect() {
  const { user, isHydrating } = useAuthStore();

  if (isHydrating) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading MedEz...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={user.role === "distributor_admin" ? "/distributor" : "/portal"} replace />;
}

export function App() {
  const hydrateSession = useAuthStore((s) => s.hydrateSession);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
            Loading view...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute allowedRoles={["distributor_admin"]} />}>
            <Route path="/distributor" element={<DistributorLayout />}>
              <Route index element={<DistributorOverviewPage />} />
              <Route path="orders" element={<DistributorOrdersPage />} />
              <Route path="invoices" element={<DistributorInvoicesPage />} />
              <Route path="requests" element={<DistributorRequestsPage />} />
              <Route path="medicines" element={<MedicinesPage />} />
              <Route path="batches" element={<BatchesPage />} />
              <Route path="suppliers" element={<SuppliersPage />} />
              <Route path="movements" element={<MovementsPage />} />
              <Route path="imports" element={<CsvImportPage />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="reports" element={<DistributorReportsPage />} />
              <Route path="notifications" element={<NotificationsPage scope="admin" />} />
              <Route path="settings" element={<CompanySettingsPage />} />
              <Route path="users" element={<UsersManagementPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
              <Route path="security" element={<ChangePasswordCard />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={["pharmacy_client"]} />}>
            <Route path="/portal" element={<PharmacyLayout />}>
              <Route index element={<PharmacyOverviewPage />} />
              <Route path="catalogue" element={<PharmacyCataloguePage />} />
              <Route path="cart" element={<PharmacyCartPage />} />
              <Route path="orders" element={<PharmacyOrdersPage />} />
              <Route path="invoices" element={<PharmacyInvoicesPage />} />
              <Route path="requests" element={<PharmacyRequestsPage />} />
              <Route path="reports" element={<PharmacyReportsPage />} />
              <Route path="notifications" element={<NotificationsPage scope="portal" />} />
              <Route path="security" element={<ChangePasswordCard />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
