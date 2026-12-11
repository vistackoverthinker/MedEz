import mongoose, { type ClientSession } from "mongoose";
import {
  buildInvoiceWhatsAppPayload,
  calculateGstBreakdown,
  GUJARAT_STATE_CODE,
  type CancelInvoiceInput,
  type InvoiceClientSnapshot,
  type InvoiceDetailView,
  type InvoiceDocumentType,
  type InvoiceItemView,
  type InvoiceListQuery,
  type InvoiceSummaryView,
  type InvoiceSupplierSnapshot,
  type PaymentView,
  type RecordPaymentInput
} from "@medez/shared";
import { AuditLogModel } from "../../models/AuditLog.js";
import { ClientModel } from "../../models/Client.js";
import { CompanySettingsModel } from "../../models/CompanySettings.js";
import { InvoiceModel, type IInvoice } from "../../models/Invoice.js";
import { InvoiceCounterModel } from "../../models/InvoiceCounter.js";
import { InvoiceItemModel, type IInvoiceItem } from "../../models/InvoiceItem.js";
import { OrderModel } from "../../models/Order.js";
import { OrderItemModel } from "../../models/OrderItem.js";
import { PaymentModel, type IPayment } from "../../models/Payment.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { runInTransaction } from "../../utils/transaction.js";
import type { RequestMeta } from "../auth/auth.service.js";
import { createNotificationInSession } from "../notifications/notifications.service.js";

function roundMoney(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

async function allocateInvoiceNumberInSession(
  session: ClientSession,
  documentType: InvoiceDocumentType,
  prefix: string
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const counterKey = `${documentType}-${year}`;

  const counter = await InvoiceCounterModel.findOneAndUpdate(
    { counterKey },
    { $inc: { seq: 1 }, $setOnInsert: { prefix: prefix.toUpperCase() } },
    { new: true, upsert: true, session }
  );

  if (!counter) {
    throw new Error("Failed to increment invoice counter");
  }

  return `${prefix.toUpperCase()}-${year}-${String(counter.seq).padStart(4, "0")}`;
}

function toInvoiceSummary(doc: { _id: unknown } & IInvoice): InvoiceSummaryView {
  const recipientPhone = doc.clientSnapshot.whatsappNumber || doc.clientSnapshot.phone;
  const whatsappShare = buildInvoiceWhatsAppPayload({
    invoiceNumber: doc.invoiceNumber,
    documentType: doc.documentType,
    orderNumber: doc.orderNumber,
    pharmacyName: doc.clientSnapshot.pharmacyName,
    supplierName: doc.supplierSnapshot.companyName,
    recipientPhone,
    isIntraState: doc.isIntraState,
    taxableSubtotal: doc.taxableSubtotal,
    cgstTotal: doc.cgstTotal,
    sgstTotal: doc.sgstTotal,
    igstTotal: doc.igstTotal,
    grandTotal: doc.grandTotal,
    balanceDue: doc.balanceDue,
    dueDate: doc.dueDate ? doc.dueDate.toISOString() : null,
    itemCount: doc.itemCount
  });

  return {
    id: String(doc._id),
    invoiceNumber: doc.invoiceNumber,
    documentType: doc.documentType,
    orderId: String(doc.orderId),
    orderNumber: doc.orderNumber,
    originalInvoiceId: doc.originalInvoiceId ? String(doc.originalInvoiceId) : null,
    originalInvoiceNumber: doc.originalInvoiceNumber ?? null,
    clientId: String(doc.clientId),
    clientSnapshot: doc.clientSnapshot,
    isIntraState: doc.isIntraState,
    taxableSubtotal: doc.taxableSubtotal,
    cgstTotal: doc.cgstTotal,
    sgstTotal: doc.sgstTotal,
    igstTotal: doc.igstTotal,
    totalTaxAmount: doc.totalTaxAmount,
    roundOff: doc.roundOff,
    grandTotal: doc.grandTotal,
    amountPaid: doc.amountPaid,
    balanceDue: doc.balanceDue,
    status: doc.status,
    issuedAt: doc.issuedAt.toISOString(),
    dueDate: doc.dueDate ? doc.dueDate.toISOString() : null,
    cancelledAt: doc.cancelledAt ? doc.cancelledAt.toISOString() : null,
    cancellationReason: doc.cancellationReason ?? "",
    itemCount: doc.itemCount,
    whatsappShare
  };
}

function toInvoiceItemView(doc: { _id: unknown } & IInvoiceItem): InvoiceItemView {
  return {
    id: String(doc._id),
    medicineId: String(doc.medicineId),
    medicineSku: doc.medicineSku,
    medicineName: doc.medicineName,
    genericName: doc.genericName,
    packSize: doc.packSize,
    unit: doc.unit,
    hsnCode: doc.hsnCode,
    gstRate: doc.gstRate,
    quantity: doc.quantity,
    unitPrice: doc.unitPrice,
    taxableAmount: doc.taxableAmount,
    cgstRate: doc.cgstRate,
    sgstRate: doc.sgstRate,
    igstRate: doc.igstRate,
    cgstAmount: doc.cgstAmount,
    sgstAmount: doc.sgstAmount,
    igstAmount: doc.igstAmount,
    lineTotal: doc.lineTotal,
    batchAllocations: (doc.batchAllocations ?? []).map((b) => ({
      batchNumber: b.batchNumber,
      expiryDate: b.expiryDate.toISOString(),
      quantity: b.quantity
    }))
  };
}

function toPaymentView(doc: { _id: unknown } & IPayment): PaymentView {
  return {
    id: String(doc._id),
    invoiceId: String(doc.invoiceId),
    invoiceNumber: doc.invoiceNumber,
    amount: doc.amount,
    paymentMode: doc.paymentMode,
    referenceNumber: doc.referenceNumber ?? "",
    paymentDate: doc.paymentDate.toISOString(),
    notes: doc.notes ?? "",
    recordedByEmail: doc.recordedByEmail,
    createdAt: doc.createdAt.toISOString()
  };
}

export async function generateInvoiceForOrderInSession(params: {
  session: ClientSession;
  orderId: string;
  actor: AuthenticatedUser;
  meta: RequestMeta;
  notes?: string;
}): Promise<InvoiceDetailView> {
  const existing = await InvoiceModel.findOne({
    orderId: new mongoose.Types.ObjectId(params.orderId),
    documentType: "tax_invoice",
    status: { $ne: "cancelled" }
  })
    .session(params.session)
    .lean();

  if (existing) {
    const items = await InvoiceItemModel.find({ invoiceId: existing._id })
      .session(params.session)
      .lean();
    return {
      ...toInvoiceSummary(existing),
      supplierSnapshot: existing.supplierSnapshot,
      items: items.map(toInvoiceItemView),
      payments: []
    };
  }

  const order = await OrderModel.findById(params.orderId).session(params.session).lean();
  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
  }
  if (!["confirmed", "dispatched", "delivered"].includes(order.status)) {
    throw new AppError(
      400,
      "ORDER_NOT_CONFIRMED",
      "Invoices can only be generated for confirmed, dispatched, or delivered orders"
    );
  }

  const [client, settings, orderItems] = await Promise.all([
    ClientModel.findById(order.clientId).session(params.session).lean(),
    CompanySettingsModel.findOne({ singletonKey: "primary" }).session(params.session).lean(),
    OrderItemModel.find({ orderId: order._id, approvedQuantity: { $gt: 0 } })
      .session(params.session)
      .lean()
  ]);

  if (!client) {
    throw new AppError(404, "CLIENT_NOT_FOUND", "Client profile not found for order");
  }
  if (orderItems.length === 0) {
    throw new AppError(400, "NO_APPROVED_ITEMS", "Order has no approved items to invoice");
  }

  const supplierSnapshot: InvoiceSupplierSnapshot = {
    companyName: settings?.companyName ?? "MedEz Pharma Distributors",
    legalName: settings?.legalName ?? "MedEz Pharma Distributors Pvt. Ltd.",
    gstin: settings?.gstin ?? "",
    drugLicenseForm20B: settings?.drugLicenseForm20B ?? "",
    drugLicenseForm21B: settings?.drugLicenseForm21B ?? "",
    addressLine1: settings?.addressLine1 ?? "Gujarat Pharma Hub",
    addressLine2: settings?.addressLine2 ?? "",
    city: settings?.city ?? "Ahmedabad",
    state: settings?.state ?? "Gujarat",
    stateCode: settings?.stateCode ?? GUJARAT_STATE_CODE,
    pincode: settings?.pincode ?? "380015",
    phone: settings?.phone ?? "",
    email: settings?.email ?? params.actor.email,
    bankName: settings?.bankName ?? "",
    accountNumber: settings?.accountNumber ?? "",
    ifscCode: settings?.ifscCode ?? "",
    branch: settings?.branch ?? "",
    termsAndConditions: settings?.termsAndConditions ?? ""
  };

  const clientSnapshot: InvoiceClientSnapshot = {
    clientCode: client.clientCode,
    pharmacyName: client.pharmacyName,
    legalName: client.legalName ?? "",
    ownerName: client.ownerName,
    phone: client.phone,
    whatsappNumber: client.whatsappNumber ?? "",
    email: client.email,
    gstin: client.gstin ?? "",
    drugLicenseNumber: client.drugLicenseNumber,
    addressLine1: client.addressLine1,
    addressLine2: client.addressLine2 ?? "",
    city: client.city,
    state: client.state,
    stateCode: client.stateCode,
    pincode: client.pincode
  };

  const isIntraState = supplierSnapshot.stateCode.trim() === clientSnapshot.stateCode.trim();
  const invoicePrefix = settings?.invoicePrefix ?? "MEZ";
  const invoiceNumber = await allocateInvoiceNumberInSession(
    params.session,
    "tax_invoice",
    invoicePrefix
  );

  let taxableSubtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const preparedItems = orderItems.map((item) => {
    const lineTaxable = roundMoney(item.unitPrice * item.approvedQuantity);
    const gst = calculateGstBreakdown({
      taxableAmount: lineTaxable,
      gstRate: item.gstRate,
      supplierStateCode: supplierSnapshot.stateCode,
      buyerStateCode: clientSnapshot.stateCode
    });

    taxableSubtotal = roundMoney(taxableSubtotal + gst.taxableAmount);
    cgstTotal = roundMoney(cgstTotal + gst.cgstAmount);
    sgstTotal = roundMoney(sgstTotal + gst.sgstAmount);
    igstTotal = roundMoney(igstTotal + gst.igstAmount);

    return {
      clientId: client._id,
      medicineId: item.medicineId,
      medicineSku: item.medicineSku,
      medicineName: item.medicineName,
      genericName: item.genericName,
      packSize: item.packSize,
      unit: item.unit,
      hsnCode: item.hsnCode,
      gstRate: item.gstRate,
      quantity: item.approvedQuantity,
      unitPrice: item.unitPrice,
      taxableAmount: gst.taxableAmount,
      cgstRate: gst.cgstRate,
      sgstRate: gst.sgstRate,
      igstRate: gst.igstRate,
      cgstAmount: gst.cgstAmount,
      sgstAmount: gst.sgstAmount,
      igstAmount: gst.igstAmount,
      lineTotal: gst.totalAmount,
      batchAllocations: (item.batchAllocations ?? []).map((b) => ({
        batchNumber: b.batchNumber,
        expiryDate: b.expiryDate,
        quantity: b.quantity
      }))
    };
  });

  const totalTaxAmount = roundMoney(cgstTotal + sgstTotal + igstTotal);
  const grandTotal = roundMoney(taxableSubtotal + totalTaxAmount);
  const issuedAt = new Date();
  const dueDate =
    client.paymentTermsDays > 0
      ? new Date(issuedAt.getTime() + client.paymentTermsDays * 24 * 60 * 60 * 1000)
      : issuedAt;

  const [createdInvoice] = await InvoiceModel.create(
    [
      {
        invoiceNumber,
        documentType: "tax_invoice",
        orderId: order._id,
        orderNumber: order.orderNumber,
        originalInvoiceId: null,
        originalInvoiceNumber: null,
        clientId: client._id,
        clientSnapshot,
        supplierSnapshot,
        isIntraState,
        taxableSubtotal,
        cgstTotal,
        sgstTotal,
        igstTotal,
        totalTaxAmount,
        roundOff: 0,
        grandTotal,
        amountPaid: 0,
        balanceDue: grandTotal,
        status: "issued",
        itemCount: preparedItems.length,
        issuedAt,
        dueDate,
        notes: params.notes || undefined,
        issuedByUserId: new mongoose.Types.ObjectId(params.actor.id),
        issuedByEmail: params.actor.email
      }
    ],
    { session: params.session }
  );

  if (!createdInvoice) {
    throw new Error("Failed to create invoice");
  }

  const insertedItems = await InvoiceItemModel.create(
    preparedItems.map((item) => ({
      ...item,
      invoiceId: createdInvoice._id
    })),
    { session: params.session }
  );

  await createNotificationInSession({
    session: params.session,
    recipientRole: "pharmacy_client",
    clientId: String(client._id),
    title: `GST Invoice ${createdInvoice.invoiceNumber} Issued`,
    message: `Tax invoice for Order ${order.orderNumber} (₹${grandTotal.toFixed(2)}) is ready.`,
    type: "order_confirmed",
    entityType: "invoice",
    entityId: String(createdInvoice._id)
  });

  await AuditLogModel.create(
    [
      {
        actorUserId: new mongoose.Types.ObjectId(params.actor.id),
        actorRole: params.actor.role,
        actorEmail: params.actor.email,
        action: "INVOICE_GENERATED",
        entityType: "invoice",
        entityId: String(createdInvoice._id),
        clientId: client._id,
        metadata: {
          invoiceNumber: createdInvoice.invoiceNumber,
          orderNumber: order.orderNumber,
          grandTotal
        },
        ipAddress: params.meta.ipAddress,
        userAgent: params.meta.userAgent
      }
    ],
    { session: params.session }
  );

  return {
    ...toInvoiceSummary(createdInvoice),
    supplierSnapshot,
    items: insertedItems.map(toInvoiceItemView),
    payments: []
  };
}

export async function generateInvoiceForOrder(
  orderId: string,
  actor: AuthenticatedUser,
  meta: RequestMeta,
  notes?: string
): Promise<InvoiceDetailView> {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "INVALID_ORDER_ID", "Invalid order ID");
  }

  return runInTransaction((session) =>
    generateInvoiceForOrderInSession({ session, orderId, actor, meta, notes })
  );
}

export async function listInvoices(
  query: InvoiceListQuery,
  scopedClientId?: string
): Promise<{
  items: InvoiceSummaryView[];
  total: number;
  page: number;
  limit: number;
}> {
  const filter: Record<string, unknown> = {};
  if (scopedClientId) {
    filter.clientId = new mongoose.Types.ObjectId(scopedClientId);
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.documentType) {
    filter.documentType = query.documentType;
  }
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { invoiceNumber: regex },
      { orderNumber: regex },
      { "clientSnapshot.pharmacyName": regex },
      { "clientSnapshot.clientCode": regex }
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    InvoiceModel.find(filter).sort({ issuedAt: -1 }).skip(skip).limit(query.limit).lean(),
    InvoiceModel.countDocuments(filter)
  ]);

  return {
    items: docs.map(toInvoiceSummary),
    total,
    page: query.page,
    limit: query.limit
  };
}

export async function getInvoiceDetail(
  invoiceId: string,
  scopedClientId?: string
): Promise<InvoiceDetailView> {
  if (!mongoose.isValidObjectId(invoiceId)) {
    throw new AppError(400, "INVALID_INVOICE_ID", "Invalid invoice ID");
  }

  const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(invoiceId) };
  if (scopedClientId) {
    filter.clientId = new mongoose.Types.ObjectId(scopedClientId);
  }

  const invoice = await InvoiceModel.findOne(filter).lean();
  if (!invoice) {
    throw new AppError(404, "INVOICE_NOT_FOUND", "Invoice not found");
  }

  const itemFilter: Record<string, unknown> = { invoiceId: invoice._id };
  if (scopedClientId) {
    itemFilter.clientId = new mongoose.Types.ObjectId(scopedClientId);
  }

  const [items, payments] = await Promise.all([
    InvoiceItemModel.find(itemFilter).sort({ createdAt: 1 }).lean(),
    PaymentModel.find({ invoiceId: invoice._id }).sort({ paymentDate: -1 }).lean()
  ]);

  return {
    ...toInvoiceSummary(invoice),
    supplierSnapshot: invoice.supplierSnapshot,
    items: items.map(toInvoiceItemView),
    payments: payments.map(toPaymentView)
  };
}

export async function recordInvoicePayment(
  invoiceId: string,
  input: RecordPaymentInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<InvoiceDetailView> {
  if (!mongoose.isValidObjectId(invoiceId)) {
    throw new AppError(400, "INVALID_INVOICE_ID", "Invalid invoice ID");
  }

  await runInTransaction(async (session) => {
    const invoice = await InvoiceModel.findById(invoiceId).session(session);
    if (!invoice) {
      throw new AppError(404, "INVOICE_NOT_FOUND", "Invoice not found");
    }
    if (invoice.documentType !== "tax_invoice" || invoice.status === "cancelled") {
      throw new AppError(400, "INVOICE_NOT_PAYABLE", "Payments cannot be recorded on cancelled invoices or credit notes");
    }
    if (input.amount > invoice.balanceDue + 0.01) {
      throw new AppError(
        400,
        "OVERPAYMENT_NOT_ALLOWED",
        `Payment ₹${input.amount.toFixed(2)} exceeds remaining balance ₹${invoice.balanceDue.toFixed(2)}`
      );
    }

    const paymentDate = input.paymentDate ? new Date(input.paymentDate) : new Date();
    await PaymentModel.create(
      [
        {
          invoiceId: invoice._id,
          invoiceNumber: invoice.invoiceNumber,
          clientId: invoice.clientId,
          amount: roundMoney(input.amount),
          paymentMode: input.paymentMode,
          referenceNumber: input.referenceNumber || undefined,
          paymentDate,
          notes: input.notes || undefined,
          recordedByUserId: new mongoose.Types.ObjectId(actor.id),
          recordedByEmail: actor.email
        }
      ],
      { session }
    );

    invoice.amountPaid = roundMoney(invoice.amountPaid + input.amount);
    invoice.balanceDue = roundMoney(Math.max(0, invoice.grandTotal - invoice.amountPaid));
    invoice.status = invoice.balanceDue <= 0.01 ? "paid" : "partially_paid";
    if (invoice.status === "paid") {
      invoice.balanceDue = 0;
    }
    await invoice.save({ session });

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "PAYMENT_RECORDED",
          entityType: "invoice",
          entityId: String(invoice._id),
          clientId: invoice.clientId,
          metadata: {
            invoiceNumber: invoice.invoiceNumber,
            amount: input.amount,
            paymentMode: input.paymentMode,
            balanceDue: invoice.balanceDue
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );
  });

  return getInvoiceDetail(invoiceId);
}

export async function cancelInvoiceWithCreditNoteInSession(params: {
  session: ClientSession;
  invoiceId: string;
  input: CancelInvoiceInput;
  actor: AuthenticatedUser;
  meta: RequestMeta;
}): Promise<{ cancelledInvoiceId: string; creditNoteNumber: string | null }> {
  const invoice = await InvoiceModel.findById(params.invoiceId).session(params.session);
  if (!invoice) {
    throw new AppError(404, "INVOICE_NOT_FOUND", "Invoice not found");
  }
  if (invoice.documentType !== "tax_invoice") {
    throw new AppError(400, "CANNOT_CANCEL_CREDIT_NOTE", "Credit notes cannot be cancelled");
  }
  if (invoice.status === "cancelled") {
    throw new AppError(409, "INVOICE_ALREADY_CANCELLED", "Invoice is already cancelled");
  }

  invoice.status = "cancelled";
  invoice.balanceDue = 0;
  invoice.cancelledAt = new Date();
  invoice.cancellationReason = params.input.reason;
  await invoice.save({ session: params.session });

  let creditNoteNumber: string | null = null;
  if (params.input.issueCreditNote) {
    const settings = await CompanySettingsModel.findOne({ singletonKey: "primary" })
      .select("creditNotePrefix")
      .session(params.session)
      .lean();
    const cnPrefix = settings?.creditNotePrefix ?? "MEZ-CN";
    creditNoteNumber = await allocateInvoiceNumberInSession(
      params.session,
      "credit_note",
      cnPrefix
    );

    const originalItems = await InvoiceItemModel.find({ invoiceId: invoice._id })
      .session(params.session)
      .lean();

    const [creditNote] = await InvoiceModel.create(
      [
        {
          invoiceNumber: creditNoteNumber,
          documentType: "credit_note",
          orderId: invoice.orderId,
          orderNumber: invoice.orderNumber,
          originalInvoiceId: invoice._id,
          originalInvoiceNumber: invoice.invoiceNumber,
          clientId: invoice.clientId,
          clientSnapshot: invoice.clientSnapshot,
          supplierSnapshot: invoice.supplierSnapshot,
          isIntraState: invoice.isIntraState,
          taxableSubtotal: invoice.taxableSubtotal,
          cgstTotal: invoice.cgstTotal,
          sgstTotal: invoice.sgstTotal,
          igstTotal: invoice.igstTotal,
          totalTaxAmount: invoice.totalTaxAmount,
          roundOff: invoice.roundOff,
          grandTotal: invoice.grandTotal,
          amountPaid: 0,
          balanceDue: 0,
          status: "credit_note",
          itemCount: originalItems.length,
          issuedAt: new Date(),
          dueDate: null,
          cancellationReason: params.input.reason,
          issuedByUserId: new mongoose.Types.ObjectId(params.actor.id),
          issuedByEmail: params.actor.email
        }
      ],
      { session: params.session }
    );

    if (creditNote && originalItems.length > 0) {
      await InvoiceItemModel.create(
        originalItems.map((item) => ({
          invoiceId: creditNote._id,
          clientId: item.clientId,
          medicineId: item.medicineId,
          medicineSku: item.medicineSku,
          medicineName: item.medicineName,
          genericName: item.genericName,
          packSize: item.packSize,
          unit: item.unit,
          hsnCode: item.hsnCode,
          gstRate: item.gstRate,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          taxableAmount: item.taxableAmount,
          cgstRate: item.cgstRate,
          sgstRate: item.sgstRate,
          igstRate: item.igstRate,
          cgstAmount: item.cgstAmount,
          sgstAmount: item.sgstAmount,
          igstAmount: item.igstAmount,
          lineTotal: item.lineTotal,
          batchAllocations: item.batchAllocations
        })),
        { session: params.session }
      );
    }
  }

  await createNotificationInSession({
    session: params.session,
    recipientRole: "pharmacy_client",
    clientId: String(invoice.clientId),
    title: `Invoice ${invoice.invoiceNumber} Cancelled`,
    message: creditNoteNumber
      ? `Credit Note ${creditNoteNumber} issued (${params.input.reason}).`
      : `Invoice cancelled (${params.input.reason}).`,
    type: "order_cancelled",
    entityType: "invoice",
    entityId: String(invoice._id)
  });

  await AuditLogModel.create(
    [
      {
        actorUserId: new mongoose.Types.ObjectId(params.actor.id),
        actorRole: params.actor.role,
        actorEmail: params.actor.email,
        action: "INVOICE_CANCELLED",
        entityType: "invoice",
        entityId: String(invoice._id),
        clientId: invoice.clientId,
        metadata: {
          invoiceNumber: invoice.invoiceNumber,
          creditNoteNumber,
          reason: params.input.reason
        },
        ipAddress: params.meta.ipAddress,
        userAgent: params.meta.userAgent
      }
    ],
    { session: params.session }
  );

  return {
    cancelledInvoiceId: String(invoice._id),
    creditNoteNumber
  };
}

export async function cancelInvoiceWithCreditNote(
  invoiceId: string,
  input: CancelInvoiceInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<InvoiceDetailView> {
  if (!mongoose.isValidObjectId(invoiceId)) {
    throw new AppError(400, "INVALID_INVOICE_ID", "Invalid invoice ID");
  }

  await runInTransaction((session) =>
    cancelInvoiceWithCreditNoteInSession({ session, invoiceId, input, actor, meta })
  );

  return getInvoiceDetail(invoiceId);
}
