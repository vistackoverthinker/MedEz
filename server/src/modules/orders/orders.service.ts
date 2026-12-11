import crypto from "node:crypto";
import mongoose from "mongoose";
import {
  calculateGstBreakdown,
  GUJARAT_STATE_CODE,
  resolveEffectiveUnitPrice,
  type CancelOrderInput,
  type ConfirmOrderInput,
  type InvoiceDetailView,
  type OrderDetailView,
  type OrderItemView,
  type OrderListQuery,
  type OrderSummaryView,
  type ReviewOrderInput,
  type SubmitOrderInput
} from "@medez/shared";
import { AuditLogModel } from "../../models/AuditLog.js";
import { ClientModel } from "../../models/Client.js";
import { ClientPricingModel } from "../../models/ClientPricing.js";
import { CompanySettingsModel } from "../../models/CompanySettings.js";
import { InventoryMovementModel } from "../../models/InventoryMovement.js";
import { InvoiceModel } from "../../models/Invoice.js";
import { MedicineModel } from "../../models/Medicine.js";
import { MedicineBatchModel } from "../../models/MedicineBatch.js";
import { OrderModel, type IOrder } from "../../models/Order.js";
import { OrderItemModel, type IOrderItem } from "../../models/OrderItem.js";
import type { AuthenticatedUser } from "../../types/express.d.ts";
import { AppError } from "../../utils/errors.js";
import { runInTransaction } from "../../utils/transaction.js";
import type { RequestMeta } from "../auth/auth.service.js";
import { computeFefoAllocation, type FefoCandidateBatch } from "../batches/fefo.js";
import {
  cancelInvoiceWithCreditNoteInSession,
  generateInvoiceForOrderInSession
} from "../invoices/invoices.service.js";
import { createNotificationInSession } from "../notifications/notifications.service.js";

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ORD-${y}${m}${d}-${suffix}`;
}

function roundMoney(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

function toOrderSummary(doc: { _id: unknown } & IOrder): OrderSummaryView {
  return {
    id: String(doc._id),
    orderNumber: doc.orderNumber,
    clientId: String(doc.clientId),
    clientCode: doc.clientCode,
    pharmacyName: doc.pharmacyName,
    placedByEmail: doc.placedByEmail,
    status: doc.status,
    subtotal: doc.subtotal,
    estimatedTaxTotal: doc.estimatedTaxTotal,
    estimatedGrandTotal: doc.estimatedGrandTotal,
    clientNotes: doc.clientNotes ?? "",
    distributorNotes: doc.distributorNotes ?? "",
    itemCount: doc.itemCount,
    confirmedAt: doc.confirmedAt ? doc.confirmedAt.toISOString() : null,
    dispatchedAt: doc.dispatchedAt ? doc.dispatchedAt.toISOString() : null,
    deliveredAt: doc.deliveredAt ? doc.deliveredAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString()
  };
}

function toOrderItemView(doc: { _id: unknown } & IOrderItem): OrderItemView {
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
    requestedQuantity: doc.requestedQuantity,
    approvedQuantity: doc.approvedQuantity,
    unitPrice: doc.unitPrice,
    isCustomPrice: doc.isCustomPrice,
    lineSubtotal: doc.lineSubtotal,
    batchAllocations: (doc.batchAllocations ?? []).map((a) => ({
      batchId: String(a.batchId),
      batchNumber: a.batchNumber,
      expiryDate: a.expiryDate.toISOString(),
      quantity: a.quantity,
      reserved: a.reserved,
      deducted: a.deducted
    }))
  };
}

async function getSupplierStateCode(): Promise<string> {
  const settings = await CompanySettingsModel.findOne({ singletonKey: "primary" })
    .select("stateCode")
    .lean();
  return settings?.stateCode ?? GUJARAT_STATE_CODE;
}

export async function submitClientOrder(
  clientId: string,
  input: SubmitOrderInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<OrderDetailView> {
  if (!mongoose.isValidObjectId(clientId)) {
    throw new AppError(400, "INVALID_CLIENT_ID", "Invalid client ID");
  }

  // Merge duplicate medicineIds cleanly
  const qtyByMedicine = new Map<string, number>();
  for (const item of input.items) {
    if (!mongoose.isValidObjectId(item.medicineId)) {
      throw new AppError(400, "INVALID_MEDICINE_ID", `Invalid medicineId ${item.medicineId}`);
    }
    qtyByMedicine.set(item.medicineId, (qtyByMedicine.get(item.medicineId) ?? 0) + item.quantity);
  }

  const medicineObjectIds = [...qtyByMedicine.keys()].map((id) => new mongoose.Types.ObjectId(id));
  const clientObjectId = new mongoose.Types.ObjectId(clientId);

  const [client, supplierStateCode, medicines, pricingDocs] = await Promise.all([
    ClientModel.findById(clientObjectId).lean(),
    getSupplierStateCode(),
    MedicineModel.find({ _id: { $in: medicineObjectIds }, isActive: true }).lean(),
    ClientPricingModel.find({
      clientId: clientObjectId,
      medicineId: { $in: medicineObjectIds },
      isActive: true
    }).lean()
  ]);

  if (!client || !client.isActive) {
    throw new AppError(403, "CLIENT_INACTIVE", "Pharmacy client account is not active");
  }

  const medMap = new Map(medicines.map((m) => [String(m._id), m]));
  const priceMap = new Map(pricingDocs.map((p) => [String(p.medicineId), p]));

  const now = new Date();
  const batches = await MedicineBatchModel.find({
    medicineId: { $in: medicineObjectIds },
    isActive: true,
    expiryDate: { $gt: now },
    quantityAvailable: { $gt: 0 }
  })
    .select("medicineId quantityAvailable quantityReserved")
    .lean();

  const sellableMap = new Map<string, number>();
  for (const b of batches) {
    const key = String(b.medicineId);
    const sellable = Math.max(0, b.quantityAvailable - b.quantityReserved);
    sellableMap.set(key, (sellableMap.get(key) ?? 0) + sellable);
  }

  let subtotal = 0;
  let estimatedTaxTotal = 0;

  const preparedItems: Array<{
    medicineId: mongoose.Types.ObjectId;
    medicineSku: string;
    medicineName: string;
    genericName: string;
    packSize: string;
    unit: string;
    hsnCode: string;
    gstRate: number;
    requestedQuantity: number;
    approvedQuantity: number;
    unitPrice: number;
    isCustomPrice: boolean;
    lineSubtotal: number;
  }> = [];

  for (const [medId, qty] of qtyByMedicine.entries()) {
    const med = medMap.get(medId);
    if (!med) {
      throw new AppError(404, "MEDICINE_NOT_FOUND", `Medicine ${medId} is unavailable or inactive`);
    }

    const available = sellableMap.get(medId) ?? 0;
    if (qty > available) {
      throw new AppError(
        409,
        "INSUFFICIENT_STOCK",
        `Insufficient stock for ${med.name} (requested ${qty}, available ${available})`
      );
    }

    const override = priceMap.get(medId);
    const resolvedPrice = resolveEffectiveUnitPrice({
      defaultSalePrice: med.defaultSalePrice,
      override: override ? { customPrice: override.customPrice, isActive: override.isActive } : null
    });

    const lineSubtotal = roundMoney(resolvedPrice.unitPrice * qty);
    const gst = calculateGstBreakdown({
      taxableAmount: lineSubtotal,
      gstRate: med.gstRate,
      supplierStateCode,
      buyerStateCode: client.stateCode
    });

    subtotal = roundMoney(subtotal + lineSubtotal);
    estimatedTaxTotal = roundMoney(estimatedTaxTotal + gst.totalTaxAmount);

    preparedItems.push({
      medicineId: med._id,
      medicineSku: med.sku,
      medicineName: med.name,
      genericName: med.genericName,
      packSize: med.packSize,
      unit: med.unit,
      hsnCode: med.hsnCode,
      gstRate: med.gstRate,
      requestedQuantity: qty,
      approvedQuantity: qty,
      unitPrice: resolvedPrice.unitPrice,
      isCustomPrice: resolvedPrice.isCustomPrice,
      lineSubtotal
    });
  }

  const estimatedGrandTotal = roundMoney(subtotal + estimatedTaxTotal);
  const orderNumber = generateOrderNumber();

  // Order submission creates order + items WITHOUT deducting or reserving stock yet.
  return runInTransaction(async (session) => {
    const [order] = await OrderModel.create(
      [
        {
          orderNumber,
          clientId: client._id,
          clientCode: client.clientCode,
          pharmacyName: client.pharmacyName,
          placedByUserId: new mongoose.Types.ObjectId(actor.id),
          placedByEmail: actor.email,
          status: "submitted",
          subtotal,
          estimatedTaxTotal,
          estimatedGrandTotal,
          clientNotes: input.clientNotes || undefined,
          itemCount: preparedItems.length
        }
      ],
      { session }
    );

    if (!order) {
      throw new Error("Failed to create order");
    }

    const insertedItems = await OrderItemModel.create(
      preparedItems.map((item) => ({
        ...item,
        orderId: order._id,
        clientId: client._id,
        batchAllocations: []
      })),
      { session }
    );

    await createNotificationInSession({
      session,
      recipientRole: "distributor_admin",
      clientId: null,
      title: `New Order ${order.orderNumber}`,
      message: `${client.pharmacyName} (${client.clientCode}) submitted an order for ₹${estimatedGrandTotal.toFixed(2)}.`,
      type: "order_submitted",
      entityType: "order",
      entityId: String(order._id)
    });

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "ORDER_SUBMITTED",
          entityType: "order",
          entityId: String(order._id),
          clientId: client._id,
          metadata: {
            orderNumber: order.orderNumber,
            itemCount: order.itemCount,
            estimatedGrandTotal: order.estimatedGrandTotal
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return {
      ...toOrderSummary(order),
      items: insertedItems.map(toOrderItemView)
    };
  });
}

export async function listOrders(
  query: OrderListQuery,
  scopedClientId?: string
): Promise<{
  items: OrderSummaryView[];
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
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ orderNumber: regex }, { pharmacyName: regex }, { clientCode: regex }];
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    OrderModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    OrderModel.countDocuments(filter)
  ]);

  return {
    items: docs.map(toOrderSummary),
    total,
    page: query.page,
    limit: query.limit
  };
}

export async function getOrderDetail(
  orderId: string,
  scopedClientId?: string
): Promise<OrderDetailView> {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "INVALID_ORDER_ID", "Invalid order ID");
  }

  const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(orderId) };
  if (scopedClientId) {
    filter.clientId = new mongoose.Types.ObjectId(scopedClientId);
  }

  const order = await OrderModel.findOne(filter).lean();
  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
  }

  const itemFilter: Record<string, unknown> = { orderId: order._id };
  if (scopedClientId) {
    itemFilter.clientId = new mongoose.Types.ObjectId(scopedClientId);
  }
  const items = await OrderItemModel.find(itemFilter).sort({ createdAt: 1 }).lean();

  return {
    ...toOrderSummary(order),
    items: items.map(toOrderItemView)
  };
}

export async function reviewOrderByAdmin(
  orderId: string,
  input: ReviewOrderInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<OrderSummaryView> {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "INVALID_ORDER_ID", "Invalid order ID");
  }

  return runInTransaction(async (session) => {
    const order = await OrderModel.findById(orderId).session(session);
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    if (order.status !== "submitted" && order.status !== "under_review") {
      throw new AppError(400, "INVALID_ORDER_TRANSITION", `Cannot review order in status "${order.status}"`);
    }

    order.reviewedByUserId = new mongoose.Types.ObjectId(actor.id);
    order.reviewedByEmail = actor.email;
    if (input.distributorNotes) {
      order.distributorNotes = input.distributorNotes;
    }

    if (input.action === "under_review") {
      order.status = "under_review";
    } else {
      order.status = "rejected";
      order.rejectedAt = new Date();
    }

    await order.save({ session });

    if (order.status === "rejected") {
      await createNotificationInSession({
        session,
        recipientRole: "pharmacy_client",
        clientId: String(order.clientId),
        title: `Order ${order.orderNumber} Rejected`,
        message: input.distributorNotes || "Order was rejected by distributor.",
        type: "order_rejected",
        entityType: "order",
        entityId: String(order._id)
      });
    }

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: order.status === "rejected" ? "ORDER_REJECTED" : "ORDER_MARKED_UNDER_REVIEW",
          entityType: "order",
          entityId: String(order._id),
          clientId: order.clientId,
          metadata: { orderNumber: order.orderNumber, distributorNotes: order.distributorNotes },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return toOrderSummary(order);
  });
}

export async function confirmOrderByAdmin(
  orderId: string,
  input: ConfirmOrderInput,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<OrderDetailView & { generatedInvoice: InvoiceDetailView | null }> {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "INVALID_ORDER_ID", "Invalid order ID");
  }

  return runInTransaction(async (session) => {
    const order = await OrderModel.findById(orderId).session(session);
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    if (order.status !== "submitted" && order.status !== "under_review") {
      throw new AppError(
        400,
        "INVALID_ORDER_TRANSITION",
        `Cannot confirm order in status "${order.status}"`
      );
    }

    const [client, supplierStateCode, items] = await Promise.all([
      ClientModel.findById(order.clientId).select("stateCode").session(session).lean(),
      getSupplierStateCode(),
      OrderItemModel.find({ orderId: order._id }).session(session)
    ]);

    const buyerStateCode = client?.stateCode ?? GUJARAT_STATE_CODE;
    const overrideQtyMap = new Map<string, number>();
    for (const adj of input.approvedQuantities ?? []) {
      overrideQtyMap.set(adj.orderItemId, adj.approvedQuantity);
    }

    const now = new Date();
    let subtotal = 0;
    let estimatedTaxTotal = 0;

    for (const item of items) {
      const requested = item.requestedQuantity;
      const overrideQty = overrideQtyMap.get(String(item._id));
      const approvedQty = overrideQty !== undefined ? overrideQty : requested;

      if (approvedQty < 0 || approvedQty > requested) {
        throw new AppError(
          400,
          "INVALID_APPROVED_QUANTITY",
          `Approved quantity for ${item.medicineName} must be between 0 and ${requested}`
        );
      }

      item.approvedQuantity = approvedQty;
      item.lineSubtotal = roundMoney(item.unitPrice * approvedQty);

      if (approvedQty > 0) {
        const batches = await MedicineBatchModel.find({
          medicineId: item.medicineId,
          isActive: true,
          expiryDate: { $gt: now },
          quantityAvailable: { $gt: 0 }
        })
          .sort({ expiryDate: 1, _id: 1 })
          .session(session);

        const candidates: FefoCandidateBatch[] = batches.map((b) => ({
          id: String(b._id),
          batchNumber: b.batchNumber,
          expiryDate: b.expiryDate,
          quantityAvailable: b.quantityAvailable,
          quantityReserved: b.quantityReserved,
          salePrice: b.salePrice,
          isActive: b.isActive
        }));

        const fefo = computeFefoAllocation(candidates, approvedQty, now);
        if (fefo.shortfall > 0) {
          throw new AppError(
            409,
            "INSUFFICIENT_VALID_STOCK",
            `Insufficient non-expired stock for ${item.medicineName} (approved ${approvedQty}, available ${fefo.totalAllocated})`
          );
        }

        const allocations = [];
        for (const slice of fefo.allocations) {
          const updatedBatch = await MedicineBatchModel.findOneAndUpdate(
            {
              _id: new mongoose.Types.ObjectId(slice.batchId),
              $expr: {
                $gte: [{ $subtract: ["$quantityAvailable", "$quantityReserved"] }, slice.quantity]
              }
            },
            { $inc: { quantityReserved: slice.quantity } },
            { new: true, session }
          );

          if (!updatedBatch) {
            throw new AppError(
              409,
              "CONCURRENT_STOCK_CONFLICT",
              `Sellable stock changed concurrently for batch ${slice.batchNumber}`
            );
          }

          await InventoryMovementModel.create(
            [
              {
                medicineId: item.medicineId,
                batchId: updatedBatch._id,
                batchNumber: updatedBatch.batchNumber,
                movementType: "order_reserve",
                quantityDelta: 0,
                balanceAfter: updatedBatch.quantityAvailable,
                referenceType: "order",
                referenceId: order.orderNumber,
                reason: `Reserved ${slice.quantity} units for order ${order.orderNumber}`,
                actorUserId: new mongoose.Types.ObjectId(actor.id),
                actorEmail: actor.email
              }
            ],
            { session }
          );

          allocations.push({
            batchId: updatedBatch._id,
            batchNumber: updatedBatch.batchNumber,
            expiryDate: updatedBatch.expiryDate,
            quantity: slice.quantity,
            reserved: true,
            deducted: false
          });
        }

        item.batchAllocations = allocations;
      } else {
        item.batchAllocations = [];
      }

      await item.save({ session });

      const gst = calculateGstBreakdown({
        taxableAmount: item.lineSubtotal,
        gstRate: item.gstRate,
        supplierStateCode,
        buyerStateCode
      });
      subtotal = roundMoney(subtotal + item.lineSubtotal);
      estimatedTaxTotal = roundMoney(estimatedTaxTotal + gst.totalTaxAmount);
    }

    order.subtotal = subtotal;
    order.estimatedTaxTotal = estimatedTaxTotal;
    order.estimatedGrandTotal = roundMoney(subtotal + estimatedTaxTotal);
    order.status = "confirmed";
    order.confirmedAt = new Date();
    order.reviewedByUserId = new mongoose.Types.ObjectId(actor.id);
    order.reviewedByEmail = actor.email;
    if (input.distributorNotes) {
      order.distributorNotes = input.distributorNotes;
    }
    await order.save({ session });

    await createNotificationInSession({
      session,
      recipientRole: "pharmacy_client",
      clientId: String(order.clientId),
      title: `Order ${order.orderNumber} Confirmed`,
      message: `Your order has been confirmed and FEFO stock reserved (₹${order.estimatedGrandTotal.toFixed(2)}).`,
      type: "order_confirmed",
      entityType: "order",
      entityId: String(order._id)
    });

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "ORDER_CONFIRMED_AND_RESERVED",
          entityType: "order",
          entityId: String(order._id),
          clientId: order.clientId,
          metadata: { orderNumber: order.orderNumber, estimatedGrandTotal: order.estimatedGrandTotal },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    let generatedInvoice: InvoiceDetailView | null = null;
    if (input.autoGenerateInvoice !== false && subtotal > 0) {
      generatedInvoice = await generateInvoiceForOrderInSession({
        session,
        orderId: String(order._id),
        actor,
        meta
      });
    }

    return {
      ...toOrderSummary(order),
      items: items.map(toOrderItemView),
      generatedInvoice
    };
  });
}

export async function dispatchOrderByAdmin(
  orderId: string,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<OrderDetailView> {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "INVALID_ORDER_ID", "Invalid order ID");
  }

  return runInTransaction(async (session) => {
    const order = await OrderModel.findById(orderId).session(session);
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    if (order.status !== "confirmed") {
      throw new AppError(
        400,
        "INVALID_ORDER_TRANSITION",
        `Only confirmed orders can be dispatched (current status: "${order.status}")`
      );
    }

    const items = await OrderItemModel.find({ orderId: order._id }).session(session);

    for (const item of items) {
      for (const slice of item.batchAllocations) {
        if (!slice.reserved || slice.deducted) continue;

        const updatedBatch = await MedicineBatchModel.findOneAndUpdate(
          {
            _id: slice.batchId,
            quantityAvailable: { $gte: slice.quantity },
            quantityReserved: { $gte: slice.quantity }
          },
          {
            $inc: {
              quantityAvailable: -slice.quantity,
              quantityReserved: -slice.quantity
            }
          },
          { new: true, session }
        );

        if (!updatedBatch) {
          throw new AppError(
            409,
            "CONCURRENT_STOCK_CONFLICT",
            `Reserved stock inconsistency on batch ${slice.batchNumber}`
          );
        }

        await InventoryMovementModel.create(
          [
            {
              medicineId: item.medicineId,
              batchId: updatedBatch._id,
              batchNumber: updatedBatch.batchNumber,
              movementType: "order_deduct",
              quantityDelta: -slice.quantity,
              balanceAfter: updatedBatch.quantityAvailable,
              referenceType: "order",
              referenceId: order.orderNumber,
              reason: `Dispatched ${slice.quantity} units for order ${order.orderNumber}`,
              actorUserId: new mongoose.Types.ObjectId(actor.id),
              actorEmail: actor.email
            }
          ],
          { session }
        );

        slice.deducted = true;
      }

      await item.save({ session });
    }

    order.status = "dispatched";
    order.dispatchedAt = new Date();
    await order.save({ session });

    await createNotificationInSession({
      session,
      recipientRole: "pharmacy_client",
      clientId: String(order.clientId),
      title: `Order ${order.orderNumber} Dispatched`,
      message: "Your order has been dispatched.",
      type: "order_dispatched",
      entityType: "order",
      entityId: String(order._id)
    });

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "ORDER_DISPATCHED",
          entityType: "order",
          entityId: String(order._id),
          clientId: order.clientId,
          metadata: { orderNumber: order.orderNumber },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return {
      ...toOrderSummary(order),
      items: items.map(toOrderItemView)
    };
  });
}

export async function deliverOrderByAdmin(
  orderId: string,
  actor: AuthenticatedUser,
  meta: RequestMeta
): Promise<OrderSummaryView> {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "INVALID_ORDER_ID", "Invalid order ID");
  }

  return runInTransaction(async (session) => {
    const order = await OrderModel.findById(orderId).session(session);
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    if (order.status !== "dispatched") {
      throw new AppError(400, "INVALID_ORDER_TRANSITION", "Only dispatched orders can be marked delivered");
    }

    order.status = "delivered";
    order.deliveredAt = new Date();
    await order.save({ session });

    await createNotificationInSession({
      session,
      recipientRole: "pharmacy_client",
      clientId: String(order.clientId),
      title: `Order ${order.orderNumber} Delivered`,
      message: "Your order has been marked as delivered.",
      type: "order_delivered",
      entityType: "order",
      entityId: String(order._id)
    });

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(actor.id),
          actorRole: actor.role,
          actorEmail: actor.email,
          action: "ORDER_DELIVERED",
          entityType: "order",
          entityId: String(order._id),
          clientId: order.clientId,
          metadata: { orderNumber: order.orderNumber },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      ],
      { session }
    );

    return toOrderSummary(order);
  });
}

export async function cancelOrder(params: {
  orderId: string;
  input: CancelOrderInput;
  actor: AuthenticatedUser;
  meta: RequestMeta;
  scopedClientId?: string;
}): Promise<OrderSummaryView> {
  if (!mongoose.isValidObjectId(params.orderId)) {
    throw new AppError(400, "INVALID_ORDER_ID", "Invalid order ID");
  }

  return runInTransaction(async (session) => {
    const filter: Record<string, unknown> = {
      _id: new mongoose.Types.ObjectId(params.orderId)
    };
    if (params.scopedClientId) {
      filter.clientId = new mongoose.Types.ObjectId(params.scopedClientId);
    }

    const order = await OrderModel.findOne(filter).session(session);
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    if (params.scopedClientId) {
      if (order.status !== "submitted" && order.status !== "under_review") {
        throw new AppError(
          400,
          "CANNOT_CANCEL_CONFIRMED_ORDER",
          "Confirmed or dispatched orders can only be cancelled by the distributor"
        );
      }
    } else if (!["submitted", "under_review", "confirmed"].includes(order.status)) {
      throw new AppError(
        400,
        "INVALID_ORDER_TRANSITION",
        `Cannot cancel order in status "${order.status}"`
      );
    }

    // Release reserved stock if cancelling a confirmed order
    if (order.status === "confirmed") {
      const items = await OrderItemModel.find({ orderId: order._id }).session(session);
      for (const item of items) {
        for (const slice of item.batchAllocations) {
          if (!slice.reserved || slice.deducted) continue;

          const updatedBatch = await MedicineBatchModel.findOneAndUpdate(
            {
              _id: slice.batchId,
              quantityReserved: { $gte: slice.quantity }
            },
            { $inc: { quantityReserved: -slice.quantity } },
            { new: true, session }
          );

          if (updatedBatch) {
            await InventoryMovementModel.create(
              [
                {
                  medicineId: item.medicineId,
                  batchId: updatedBatch._id,
                  batchNumber: updatedBatch.batchNumber,
                  movementType: "order_release",
                  quantityDelta: 0,
                  balanceAfter: updatedBatch.quantityAvailable,
                  referenceType: "order",
                  referenceId: order.orderNumber,
                  reason: `Released ${slice.quantity} reserved units on cancellation of ${order.orderNumber}`,
                  actorUserId: new mongoose.Types.ObjectId(params.actor.id),
                  actorEmail: params.actor.email
                }
              ],
              { session }
            );
          }

          slice.reserved = false;
        }
        await item.save({ session });
      }

      const activeInvoice = await InvoiceModel.findOne({
        orderId: order._id,
        documentType: "tax_invoice",
        status: { $ne: "cancelled" }
      })
        .select("_id")
        .session(session)
        .lean();

      if (activeInvoice) {
        await cancelInvoiceWithCreditNoteInSession({
          session,
          invoiceId: String(activeInvoice._id),
          input: {
            reason: params.input.reason || `Order ${order.orderNumber} cancelled`,
            issueCreditNote: true
          },
          actor: params.actor,
          meta: params.meta
        });
      }
    }

    order.status = "cancelled";
    order.cancelledAt = new Date();
    if (params.input.reason) {
      order.distributorNotes = params.input.reason;
    }
    await order.save({ session });

    await createNotificationInSession({
      session,
      recipientRole: params.scopedClientId ? "distributor_admin" : "pharmacy_client",
      clientId: params.scopedClientId ? null : String(order.clientId),
      title: `Order ${order.orderNumber} Cancelled`,
      message: params.input.reason || "Order has been cancelled.",
      type: "order_cancelled",
      entityType: "order",
      entityId: String(order._id)
    });

    await AuditLogModel.create(
      [
        {
          actorUserId: new mongoose.Types.ObjectId(params.actor.id),
          actorRole: params.actor.role,
          actorEmail: params.actor.email,
          action: "ORDER_CANCELLED",
          entityType: "order",
          entityId: String(order._id),
          clientId: order.clientId,
          metadata: { orderNumber: order.orderNumber, reason: params.input.reason },
          ipAddress: params.meta.ipAddress,
          userAgent: params.meta.userAgent
        }
      ],
      { session }
    );

    return toOrderSummary(order);
  });
}
