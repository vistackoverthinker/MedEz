import type { InvoiceDetailView } from "@medez/shared";
import { Download, Printer } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { WhatsAppShareButton } from "./WhatsAppShareButton";

interface InvoiceDocumentViewProps {
  invoice: InvoiceDetailView;
  scope: "admin" | "portal";
}

export function InvoiceDocumentView({ invoice, scope }: InvoiceDocumentViewProps) {
  const pdfEndpoint =
    scope === "admin"
      ? `/admin/invoices/${invoice.id}/pdf`
      : `/portal/invoices/${invoice.id}/pdf`;

  const handleDownloadPdf = async () => {
    const res = await apiClient.get<Blob>(pdfEndpoint, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${invoice.invoiceNumber}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 print:border-0 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 print:hidden">
        <WhatsAppShareButton whatsappShare={invoice.whatsappShare} />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{invoice.supplierSnapshot.companyName}</h3>
          <p className="text-xs text-slate-600">{invoice.supplierSnapshot.legalName}</p>
          <p className="text-xs text-slate-600">
            {invoice.supplierSnapshot.addressLine1}, {invoice.supplierSnapshot.city},{" "}
            {invoice.supplierSnapshot.state} - {invoice.supplierSnapshot.pincode}
          </p>
          <p className="text-xs text-slate-600">
            GSTIN: {invoice.supplierSnapshot.gstin || "N/A"} · DL 20B:{" "}
            {invoice.supplierSnapshot.drugLicenseForm20B || "N/A"}
          </p>
        </div>

        <div className="text-right text-xs">
          <p className="text-sm font-bold text-slate-900 uppercase">
            {invoice.documentType === "credit_note" ? "GST Credit Note" : "GST Tax Invoice"}
          </p>
          <p className="font-mono font-semibold text-slate-900">{invoice.invoiceNumber}</p>
          <p className="text-slate-600">Order Ref: {invoice.orderNumber}</p>
          <p className="text-slate-600">Issued: {new Date(invoice.issuedAt).toLocaleDateString("en-IN")}</p>
          {invoice.originalInvoiceNumber ? (
            <p className="text-rose-700">Against Invoice: {invoice.originalInvoiceNumber}</p>
          ) : null}
        </div>
      </div>

      <div className="text-xs text-slate-700">
        <p className="font-semibold text-slate-900">Bill To:</p>
        <p className="font-medium">
          {invoice.clientSnapshot.pharmacyName} ({invoice.clientSnapshot.clientCode})
        </p>
        <p>
          {invoice.clientSnapshot.addressLine1}, {invoice.clientSnapshot.city},{" "}
          {invoice.clientSnapshot.state} ({invoice.clientSnapshot.stateCode}) -{" "}
          {invoice.clientSnapshot.pincode}
        </p>
        <p>
          GSTIN: {invoice.clientSnapshot.gstin || "Unregistered"} · DL:{" "}
          {invoice.clientSnapshot.drugLicenseNumber} · WhatsApp:{" "}
          {invoice.clientSnapshot.whatsappNumber || invoice.clientSnapshot.phone}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 font-medium text-slate-500 uppercase">
            <tr>
              <th className="px-3 py-2">Medicine / Batch</th>
              <th className="px-3 py-2">HSN</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Rate</th>
              <th className="px-3 py-2 text-right">Taxable</th>
              <th className="px-3 py-2 text-right">GST</th>
              <th className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoice.items.map((item) => (
              <tr key={item.id}>
                <td className="px-3 py-2">
                  <div className="font-medium text-slate-900">{item.medicineName}</div>
                  <div className="text-[11px] text-slate-500">
                    {item.medicineSku} ·{" "}
                    {item.batchAllocations.map((b) => `${b.batchNumber} (${b.quantity})`).join(", ")}
                  </div>
                </td>
                <td className="px-3 py-2">{item.hsnCode}</td>
                <td className="px-3 py-2 text-right">{item.quantity}</td>
                <td className="px-3 py-2 text-right">₹{item.unitPrice.toFixed(2)}</td>
                <td className="px-3 py-2 text-right">₹{item.taxableAmount.toFixed(2)}</td>
                <td className="px-3 py-2 text-right">
                  {invoice.isIntraState
                    ? `${item.gstRate}% (C:${item.cgstAmount.toFixed(2)} + S:${item.sgstAmount.toFixed(2)})`
                    : `${item.gstRate}% (I:${item.igstAmount.toFixed(2)})`}
                </td>
                <td className="px-3 py-2 text-right font-semibold text-slate-900">
                  ₹{item.lineTotal.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap justify-between gap-4 border-t border-slate-200 pt-4 text-xs">
        <div className="max-w-md text-slate-600">
          {invoice.supplierSnapshot.bankName ? (
            <p>
              <strong>Bank:</strong> {invoice.supplierSnapshot.bankName} · A/C{" "}
              {invoice.supplierSnapshot.accountNumber} · IFSC {invoice.supplierSnapshot.ifscCode}
            </p>
          ) : null}
          {invoice.supplierSnapshot.termsAndConditions ? (
            <p className="mt-1">
              <strong>Terms:</strong> {invoice.supplierSnapshot.termsAndConditions}
            </p>
          ) : null}
        </div>

        <dl className="min-w-56 space-y-1 text-right">
          <div className="flex justify-between gap-6">
            <dt className="text-slate-500">Taxable Subtotal</dt>
            <dd>₹{invoice.taxableSubtotal.toFixed(2)}</dd>
          </div>
          {invoice.isIntraState ? (
            <>
              <div className="flex justify-between gap-6">
                <dt className="text-slate-500">CGST</dt>
                <dd>₹{invoice.cgstTotal.toFixed(2)}</dd>
              </div>
              <div className="flex justify-between gap-6">
                <dt className="text-slate-500">SGST</dt>
                <dd>₹{invoice.sgstTotal.toFixed(2)}</dd>
              </div>
            </>
          ) : (
            <div className="flex justify-between gap-6">
              <dt className="text-slate-500">IGST</dt>
              <dd>₹{invoice.igstTotal.toFixed(2)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-6 border-t border-slate-200 pt-1 text-sm font-bold text-slate-900">
            <dt>Grand Total</dt>
            <dd>₹{invoice.grandTotal.toFixed(2)}</dd>
          </div>
          <div className="flex justify-between gap-6 text-slate-600">
            <dt>Paid / Balance Due</dt>
            <dd>
              ₹{invoice.amountPaid.toFixed(2)} / ₹{invoice.balanceDue.toFixed(2)}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
