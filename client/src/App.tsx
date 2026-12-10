import { useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import type { HealthResponse } from "@medez/shared";
import { Building2, Pill, ShieldCheck } from "lucide-react";
import { apiClient } from "./lib/apiClient";

function LandingView() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .get<HealthResponse>("/health")
      .then((res) => {
        if (active) {
          setHealth(res.data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError("Backend API offline");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Pill className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">MedEz</h1>
              <p className="text-xs text-slate-500">Gujarat B2B Pharma Distribution &amp; GST Billing</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.status === "ok"
                  ? "bg-emerald-500"
                  : health?.status === "degraded"
                    ? "bg-amber-500"
                    : "bg-slate-400"
              }`}
            />
            <span>
              {health
                ? `API: ${health.status.toUpperCase()} · DB: ${health.database}`
                : error ?? "Checking API..."}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Milestone 1 Foundation Ready
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            Wholesale Medicine Inventory, FEFO Allocation &amp; GST Billing
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Separate workspaces for wholesale distributors and licensed retail pharmacies, with batch-level expiry
            tracking and Indian GST compliance.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Link
            to="/distributor"
            className="group rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-teal-500 hover:shadow-md"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-teal-50 text-teal-700 group-hover:bg-teal-600 group-hover:text-white">
              <Building2 className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">Distributor Admin Portal</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Manage batch inventory, FEFO dispatch, CSV imports, pharmacy clients, GST invoices, and analytics.
            </p>
          </Link>

          <Link
            to="/portal"
            className="group rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-sky-500 hover:shadow-md"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-sky-50 text-sky-700 group-hover:bg-sky-600 group-hover:text-white">
              <Pill className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">Pharmacy Client Portal</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Browse permitted medicine pricing, submit wholesale orders, request unavailable items, and download GST
              invoices.
            </p>
          </Link>
        </div>
      </main>
    </div>
  );
}

function PortalPlaceholder({ title }: { title: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <h2 className="text-2xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        Authentication and role-isolated workspace routes will be enabled in Milestone 2.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        Back to Overview
      </Link>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingView />} />
        <Route path="/distributor/*" element={<PortalPlaceholder title="Distributor Admin Portal" />} />
        <Route path="/portal/*" element={<PortalPlaceholder title="Pharmacy Client Portal" />} />
      </Routes>
    </BrowserRouter>
  );
}
