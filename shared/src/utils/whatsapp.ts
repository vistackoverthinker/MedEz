export interface WhatsAppSharePayload {
  recipientPhone: string;
  recipientDigits: string | null;
  whatsappUrl: string | null;
  messageText: string;
}

export function normalizeIndianPhoneForWhatsApp(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D+/g, "");
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function buildInvoiceWhatsAppPayload(params: {
  invoiceNumber: string;
  documentType: "tax_invoice" | "credit_note";
  orderNumber: string;
  pharmacyName: string;
  supplierName: string;
  recipientPhone?: string | null;
  isIntraState: boolean;
  taxableSubtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  grandTotal: number;
  balanceDue: number;
  dueDate?: string | null;
  itemCount: number;
}): WhatsAppSharePayload {
  const docLabel = params.documentType === "credit_note" ? "Credit Note" : "GST Tax Invoice";
  const taxLine = params.isIntraState
    ? `CGST: Rs.${params.cgstTotal.toFixed(2)} | SGST: Rs.${params.sgstTotal.toFixed(2)}`
    : `IGST: Rs.${params.igstTotal.toFixed(2)}`;

  const lines = [
    `*${params.supplierName}* — ${docLabel}`,
    `Invoice No: *${params.invoiceNumber}*`,
    `Order Ref: ${params.orderNumber}`,
    `Pharmacy: ${params.pharmacyName}`,
    `Items: ${params.itemCount}`,
    `Taxable Value: Rs.${params.taxableSubtotal.toFixed(2)}`,
    taxLine,
    `*Grand Total: Rs.${params.grandTotal.toFixed(2)}*`,
    `Balance Due: Rs.${params.balanceDue.toFixed(2)}`,
    params.dueDate ? `Due Date: ${new Date(params.dueDate).toLocaleDateString("en-IN")}` : null,
    `Thank you for your business!`
  ].filter((l): l is string => Boolean(l));

  const messageText = lines.join("\n");
  const recipientPhone = params.recipientPhone?.trim() ?? "";
  const recipientDigits = normalizeIndianPhoneForWhatsApp(recipientPhone);
  const whatsappUrl = recipientDigits
    ? `https://wa.me/${recipientDigits}?text=${encodeURIComponent(messageText)}`
    : null;

  return {
    recipientPhone,
    recipientDigits,
    whatsappUrl,
    messageText
  };
}
