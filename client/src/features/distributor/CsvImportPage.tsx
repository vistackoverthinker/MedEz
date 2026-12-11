import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import {
  CSV_FIELD_SPECS,
  type CsvDuplicateStrategy,
  type CsvImportHistoryItem,
  type CsvValidationErrorItem,
  type CsvValidationRowPreview
} from "@medez/shared";
import { Download, FileSpreadsheet, UploadCloud } from "lucide-react";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";

interface UploadStageData {
  importId: string;
  originalFileName: string;
  totalRows: number;
  headers: string[];
  suggestedMapping: Record<string, string>;
  sampleRows: Record<string, string>[];
}

interface ValidationStageData {
  importId: string;
  status: string;
  duplicateStrategy: CsvDuplicateStrategy;
  totalRows: number;
  validRowsCount: number;
  errorRowsCount: number;
  duplicateRowsCount: number;
  canConfirm: boolean;
  previews: CsvValidationRowPreview[];
  errors: CsvValidationErrorItem[];
}

const SAMPLE_CSV = [
  "sku,medicine_name,generic_name,manufacturer,dosage_form,pack_size,unit,hsn_code,gst_rate,schedule_type,batch_number,manufacture_date,expiry_date,quantity,purchase_price,mrp,sale_price,rack_location",
  "MED-AMOX-500,Amoxil 500 Cap,Amoxicillin 500mg,Cipla Ltd,Capsule,10x10 Strips,strip,3004,12,H,B2601,2026-01-15,2028-01-14,120,62.50,115.00,78.00,R-A1",
  "MED-PARA-650,Dolo 650 Tab,Paracetamol 650mg,Micro Labs,Tablet,15 Tabs Strip,strip,3004,12,OTC,D2604,2026-02-01,2028-02-01,250,18.20,34.00,23.50,R-B2"
].join("\n");

export function CsvImportPage() {
  const [history, setHistory] = useState<CsvImportHistoryItem[]>([]);
  const [uploadStage, setUploadStage] = useState<UploadStageData | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [duplicateStrategy, setDuplicateStrategy] = useState<CsvDuplicateStrategy>("skip");
  const [validationStage, setValidationStage] = useState<ValidationStageData | null>(null);
  const [confirmedCheck, setConfirmedCheck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await apiClient.get<{ items: CsvImportHistoryItem[] }>("/admin/imports");
      setHistory(res.data.items);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load CSV import history"));
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const downloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "medez-inventory-sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadErrorReport = async (importId: string) => {
    try {
      const res = await apiClient.get<Blob>(`/admin/imports/${importId}/errors.csv`, {
        responseType: "blob"
      });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `import-${importId}-errors.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to download error report"));
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setBusy(true);
    setError(null);
    setNotice(null);
    setValidationStage(null);
    setConfirmedCheck(false);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiClient.post<UploadStageData>("/admin/imports/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setUploadStage(res.data);
      setMapping(res.data.suggestedMapping ?? {});
      await loadHistory();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to upload CSV file"));
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  };

  const handleValidate = async () => {
    if (!uploadStage) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setConfirmedCheck(false);

    try {
      const res = await apiClient.post<ValidationStageData>(
        `/admin/imports/${uploadStage.importId}/validate`,
        {
          columnMapping: mapping,
          duplicateStrategy
        }
      );
      setValidationStage(res.data);
      await loadHistory();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Validation failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCommit = async () => {
    if (!validationStage || !confirmedCheck) return;
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await apiClient.post<{ importRecord: CsvImportHistoryItem }>(
        `/admin/imports/${validationStage.importId}/confirm`
      );
      const rec = res.data.importRecord;
      setNotice(
        `Committed ${rec.originalFileName}: ${rec.insertedMedicinesCount} new medicines, ${rec.insertedBatchesCount} new batches, ${rec.skippedRowsCount} skipped duplicates.`
      );
      setUploadStage(null);
      setValidationStage(null);
      setConfirmedCheck(false);
      await loadHistory();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to commit CSV import"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Safe CSV Inventory Import</h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload, map columns, validate batches &amp; duplicates, review errors, and explicitly confirm before committing stock.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadSampleCsv}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Download Sample CSV
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Step 1: Upload CSV File</h2>
              <p className="text-xs text-slate-500">
                Existing batch quantities and medicine prices are never silently overwritten.
              </p>
            </div>
          </div>

          <label className="cursor-pointer rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700">
            <span>{busy ? "Processing..." : "Select .csv File"}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              disabled={busy}
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {uploadStage ? (
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Step 2: Map Columns — {uploadStage.originalFileName}
              </h2>
              <p className="text-xs text-slate-500">
                Detected {uploadStage.totalRows} data rows and {uploadStage.headers.length} columns.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="font-medium text-slate-700">Duplicate Batch Policy:</span>
              <select
                value={duplicateStrategy}
                onChange={(e) => setDuplicateStrategy(e.target.value as CsvDuplicateStrategy)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="skip">Skip duplicate batches (safe default)</option>
                <option value="reject">Reject import if duplicates exist</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CSV_FIELD_SPECS.map((spec) => (
              <div key={spec.key}>
                <label className="block text-xs font-medium text-slate-700">
                  {spec.label} {spec.required ? <span className="text-rose-600">*</span> : null}
                </label>
                <select
                  value={mapping[spec.key] ?? ""}
                  onChange={(e) =>
                    setMapping((prev) => ({
                      ...prev,
                      [spec.key]: e.target.value
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="">-- Unmapped --</option>
                  {uploadStage.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleValidate()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {busy ? "Validating..." : "Validate & Preview Rows"}
          </button>
        </section>
      ) : null}

      {validationStage ? (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Step 3: Validation Report &amp; Explicit Confirmation
              </h2>
              <div className="mt-1 flex flex-wrap gap-3 text-xs">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                  Total: {validationStage.totalRows}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                  Valid: {validationStage.validRowsCount}
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">
                  Duplicate Batches: {validationStage.duplicateRowsCount}
                </span>
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-medium text-rose-700">
                  Errors: {validationStage.errorRowsCount}
                </span>
              </div>
            </div>

            {validationStage.errors.length > 0 ? (
              <button
                type="button"
                onClick={() => void downloadErrorReport(validationStage.importId)}
                className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                <Download className="h-3.5 w-3.5" />
                Download Error Report (.csv)
              </button>
            ) : null}
          </div>

          <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-medium text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Medicine</th>
                  <th className="px-3 py-2">Batch</th>
                  <th className="px-3 py-2">Qty</th>
                  <th className="px-3 py-2">Status / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {validationStage.previews.map((row) => (
                  <tr key={row.rowNumber}>
                    <td className="px-3 py-2 text-slate-500">{row.rowNumber}</td>
                    <td className="px-3 py-2 font-mono">{row.sku}</td>
                    <td className="px-3 py-2">{row.medicineName}</td>
                    <td className="px-3 py-2 font-mono">{row.batchNumber}</td>
                    <td className="px-3 py-2">{row.quantityReceived}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`mr-2 rounded-full px-2 py-0.5 font-medium ${
                          row.rowStatus === "valid"
                            ? "bg-emerald-50 text-emerald-700"
                            : row.rowStatus === "duplicate_batch"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {row.rowStatus}
                      </span>
                      <span className="text-slate-600">{row.message}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={confirmedCheck}
                disabled={!validationStage.canConfirm}
                onChange={(e) => setConfirmedCheck(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              I confirm committing {validationStage.validRowsCount} validated batch rows into inventory.
            </label>

            <button
              type="button"
              disabled={!validationStage.canConfirm || !confirmedCheck || busy}
              onClick={() => void handleConfirmCommit()}
              className="rounded-lg bg-teal-600 px-5 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? "Committing..." : "Confirm & Commit Import"}
            </button>
          </div>
        </section>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-slate-600" />
          <h2 className="text-base font-semibold text-slate-900">Import History</h2>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No CSV imports recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-medium text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2">File</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Counts</th>
                  <th className="px-3 py-2">Uploaded By</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2 text-right">Errors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{item.originalFileName}</td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {item.status === "committed"
                        ? `${item.insertedMedicinesCount} meds · ${item.insertedBatchesCount} batches · ${item.skippedRowsCount} skipped`
                        : `${item.totalRows} rows · ${item.validRowsCount} valid · ${item.errorRowsCount} errors`}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">{item.actorEmail ?? "—"}</td>
                    <td className="px-3 py-2.5 text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {item.errorRowsCount + item.duplicateRowsCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => void downloadErrorReport(item.id)}
                          className="text-teal-700 hover:underline"
                        >
                          Download CSV
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
