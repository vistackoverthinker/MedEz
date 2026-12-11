import PDFDocument from "pdfkit";
import type { InvoiceDetailView } from "@medez/shared";

export async function renderInvoicePdfBuffer(invoice: InvoiceDetailView): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const title = invoice.documentType === "credit_note" ? "GST CREDIT NOTE" : "GST TAX INVOICE";

    // Header
    doc.fontSize(16).font("Helvetica-Bold").text(invoice.supplierSnapshot.companyName, 40, 40);
    doc.fontSize(9).font("Helvetica").text(invoice.supplierSnapshot.legalName, 40, 60);
    doc.text(
      `${invoice.supplierSnapshot.addressLine1}, ${invoice.supplierSnapshot.city}, ${invoice.supplierSnapshot.state} - ${invoice.supplierSnapshot.pincode}`
    );
    doc.text(
      `GSTIN: ${invoice.supplierSnapshot.gstin || "N/A"} | DL 20B: ${invoice.supplierSnapshot.drugLicenseForm20B || "N/A"} | DL 21B: ${invoice.supplierSnapshot.drugLicenseForm21B || "N/A"}`
    );
    doc.text(`Phone: ${invoice.supplierSnapshot.phone} | Email: ${invoice.supplierSnapshot.email}`);

    // Right badge
    doc.fontSize(14).font("Helvetica-Bold").text(title, 360, 40, { align: "right" });
    doc.fontSize(9).font("Helvetica").text(`Invoice #: ${invoice.invoiceNumber}`, 360, 60, { align: "right" });
    doc.text(`Order #: ${invoice.orderNumber}`, 360, 73, { align: "right" });
    doc.text(`Issued: ${new Date(invoice.issuedAt).toLocaleDateString("en-IN")}`, 360, 86, { align: "right" });
    if (invoice.dueDate) {
      doc.text(`Due: ${new Date(invoice.dueDate).toLocaleDateString("en-IN")}`, 360, 99, { align: "right" });
    }
    if (invoice.originalInvoiceNumber) {
      doc.text(`Against Inv: ${invoice.originalInvoiceNumber}`, 360, 112, { align: "right" });
    }

    doc.moveTo(40, 130).lineTo(555, 130).stroke("#cbd5e1");

    // Buyer details
    doc.fontSize(10).font("Helvetica-Bold").text("Bill To:", 40, 142);
    doc.fontSize(9).font("Helvetica").text(
      `${invoice.clientSnapshot.pharmacyName} (${invoice.clientSnapshot.clientCode})`,
      40,
      156
    );
    doc.text(
      `${invoice.clientSnapshot.addressLine1}, ${invoice.clientSnapshot.city}, ${invoice.clientSnapshot.state} (${invoice.clientSnapshot.stateCode}) - ${invoice.clientSnapshot.pincode}`
    );
    doc.text(
      `GSTIN: ${invoice.clientSnapshot.gstin || "Unregistered"} | Drug License: ${invoice.clientSnapshot.drugLicenseNumber}`
    );
    doc.text(`Phone: ${invoice.clientSnapshot.phone} | WhatsApp: ${invoice.clientSnapshot.whatsappNumber || invoice.clientSnapshot.phone}`);

    // Table header
    let y = 218;
    doc.rect(40, y, 515, 20).fill("#f1f5f9");
    doc.fillColor("#0f172a").fontSize(8).font("Helvetica-Bold");
    doc.text("Medicine / Batch", 46, y + 6, { width: 175 });
    doc.text("HSN", 224, y + 6, { width: 40 });
    doc.text("Qty", 268, y + 6, { width: 32, align: "right" });
    doc.text("Rate", 304, y + 6, { width: 46, align: "right" });
    doc.text("Taxable", 354, y + 6, { width: 56, align: "right" });
    doc.text("GST", 414, y + 6, { width: 65, align: "right" });
    doc.text("Total", 484, y + 6, { width: 65, align: "right" });
    y += 24;

    doc.font("Helvetica").fontSize(8);
    for (const item of invoice.items) {
      if (y > 700) {
        doc.addPage();
        y = 50;
      }

      const batchesText = item.batchAllocations
        .map((b) => `${b.batchNumber} (${b.quantity})`)
        .join(", ");
      const taxSummary = invoice.isIntraState
        ? `${item.gstRate}% (C:${item.cgstAmount.toFixed(2)} S:${item.sgstAmount.toFixed(2)})`
        : `${item.gstRate}% (I:${item.igstAmount.toFixed(2)})`;

      doc.font("Helvetica-Bold").text(item.medicineName, 46, y, { width: 175 });
      doc.font("Helvetica").fontSize(7).fillColor("#475569").text(
        `${item.medicineSku}${batchesText ? ` · ${batchesText}` : ""}`,
        46,
        y + 10,
        { width: 175 }
      );
      doc.fillColor("#0f172a").fontSize(8);
      doc.text(item.hsnCode, 224, y, { width: 40 });
      doc.text(String(item.quantity), 268, y, { width: 32, align: "right" });
      doc.text(item.unitPrice.toFixed(2), 304, y, { width: 46, align: "right" });
      doc.text(item.taxableAmount.toFixed(2), 354, y, { width: 56, align: "right" });
      doc.text(taxSummary, 414, y, { width: 65, align: "right" });
      doc.font("Helvetica-Bold").text(item.lineTotal.toFixed(2), 484, y, { width: 65, align: "right" });
      doc.font("Helvetica");

      y += 26;
      doc.moveTo(40, y - 4).lineTo(555, y - 4).stroke("#e2e8f0");
    }

    y += 10;
    if (y > 680) {
      doc.addPage();
      y = 50;
    }

    // Totals summary
    const totalsX = 350;
    doc.fontSize(9).font("Helvetica");
    doc.text("Taxable Subtotal:", totalsX, y);
    doc.text(`Rs. ${invoice.taxableSubtotal.toFixed(2)}`, 460, y, { width: 95, align: "right" });
    y += 14;

    if (invoice.isIntraState) {
      doc.text("CGST Total:", totalsX, y);
      doc.text(`Rs. ${invoice.cgstTotal.toFixed(2)}`, 460, y, { width: 95, align: "right" });
      y += 14;
      doc.text("SGST Total:", totalsX, y);
      doc.text(`Rs. ${invoice.sgstTotal.toFixed(2)}`, 460, y, { width: 95, align: "right" });
      y += 14;
    } else {
      doc.text("IGST Total:", totalsX, y);
      doc.text(`Rs. ${invoice.igstTotal.toFixed(2)}`, 460, y, { width: 95, align: "right" });
      y += 14;
    }

    doc.font("Helvetica-Bold").fontSize(11);
    doc.text("Grand Total:", totalsX, y + 2);
    doc.text(`Rs. ${invoice.grandTotal.toFixed(2)}`, 460, y + 2, { width: 95, align: "right" });
    y += 18;
    doc.font("Helvetica").fontSize(9);
    doc.text("Paid / Balance Due:", totalsX, y);
    doc.text(`Rs. ${invoice.amountPaid.toFixed(2)} / Rs. ${invoice.balanceDue.toFixed(2)}`, 440, y, {
      width: 115,
      align: "right"
    });

    // Bank & Terms footer
    y += 28;
    if (invoice.supplierSnapshot.bankName || invoice.supplierSnapshot.accountNumber) {
      doc.font("Helvetica-Bold").fontSize(8).text("Bank Details:", 40, y);
      doc.font("Helvetica").text(
        `${invoice.supplierSnapshot.bankName} | A/C: ${invoice.supplierSnapshot.accountNumber} | IFSC: ${invoice.supplierSnapshot.ifscCode} | Branch: ${invoice.supplierSnapshot.branch}`,
        40,
        y + 11
      );
      y += 28;
    }

    if (invoice.supplierSnapshot.termsAndConditions) {
      doc.font("Helvetica-Bold").fontSize(8).text("Terms & Conditions:", 40, y);
      doc.font("Helvetica").text(invoice.supplierSnapshot.termsAndConditions, 40, y + 11, {
        width: 515
      });
    }

    doc.end();
  });
}
