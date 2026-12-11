import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { NotificationsPage } from "./components/NotificationsPage";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { ChangePasswordCard } from "./features/auth/ChangePasswordCard";
import { LoginPage } from "./features/auth/LoginPage";
import { AuditLogsPage } from "./features/distributor/AuditLogsPage";
import { BatchesPage } from "./features/distributor/BatchesPage";
import { ClientsPage } from "./features/distributor/ClientsPage";
import { CompanySettingsPage } from "./features/distributor/CompanySettingsPage";
import { CsvImportPage } from "./features/distributor/CsvImportPage";
import { DistributorInvoicesPage } from "./features/distributor/DistributorInvoicesPage";
import { DistributorOrdersPage } from "./features/distributor/DistributorOrdersPage";
import { DistributorOverviewPage } from "./features/distributor/DistributorOverviewPage";
import { DistributorRequestsPage } from "./features/distributor/DistributorRequestsPage";
import { MedicinesPage } from "./features/distributor/MedicinesPage";
import { MovementsPage } from "./features/distributor/MovementsPage";
import { SuppliersPage } from "./features/distributor/SuppliersPage";
import { UsersManagementPage } from "./features/distributor/UsersManagementPage";
import { PharmacyCartPage } from "./features/pharmacy/PharmacyCartPage";
import { PharmacyCataloguePage } from "./features/pharmacy/PharmacyCataloguePage";
import { PharmacyInvoicesPage } from "./features/pharmacy/PharmacyInvoicesPage";
import { PharmacyOrdersPage } from "./features/pharmacy/PharmacyOrdersPage";
import { PharmacyOverviewPage } from "./features/pharmacy/PharmacyOverviewPage";
import { PharmacyRequestsPage } from "./features/pharmacy/PharmacyRequestsPage";
import { DistributorLayout } from "./layouts/DistributorLayout";
import { PharmacyLayout } from "./layouts/PharmacyLayout";
import { useAuthStore } from "./stores/authStore";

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
            <Route path="notifications" element={<NotificationsPage scope="portal" />} />
            <Route path="security" element={<ChangePasswordCard />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
