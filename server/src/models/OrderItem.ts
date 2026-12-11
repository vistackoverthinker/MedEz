import mongoose, { type Document, type Model, Schema } from "mongoose";

export interface IOrderBatchAllocation {
  batchId: mongoose.Types.ObjectId;
  batchNumber: string;
  expiryDate: Date;
  quantity: number;
  reserved: boolean;
  deducted: boolean;
}

export interface IOrderItem {
  orderId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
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
  batchAllocations: IOrderBatchAllocation[];
  createdAt: Date;
  updatedAt: Date;
}

export type OrderItemDocument = IOrderItem & Document;

const batchAllocationSubSchema = new Schema<IOrderBatchAllocation>(
  {
    batchId: { type: Schema.Types.ObjectId, ref: "MedicineBatch", required: true },
    batchNumber: { type: String, required: true, uppercase: true, trim: true },
    expiryDate: { type: Date, required: true },
    quantity: { type: Number, required: true, min: 1 },
    reserved: { type: Boolean, default: true },
    deducted: { type: Boolean, default: false }
  },
  { _id: false }
);

const orderItemSchema = new Schema<IOrderItem>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    medicineId: { type: Schema.Types.ObjectId, ref: "Medicine", required: true },
    medicineSku: { type: String, required: true, uppercase: true, trim: true },
    medicineName: { type: String, required: true, trim: true },
    genericName: { type: String, required: true, trim: true },
    packSize: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true },
    hsnCode: { type: String, required: true, trim: true },
    gstRate: { type: Number, required: true, min: 0 },
    requestedQuantity: { type: Number, required: true, min: 1 },
    approvedQuantity: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    isCustomPrice: { type: Boolean, default: false },
    lineSubtotal: { type: Number, required: true, min: 0 },
    batchAllocations: { type: [batchAllocationSubSchema], default: [] }
  },
  {
    collection: "order_items",
    timestamps: true
  }
);

orderItemSchema.index({ orderId: 1 });
orderItemSchema.index({ clientId: 1, orderId: 1 });

export const OrderItemModel: Model<IOrderItem> =
  mongoose.models.OrderItem ?? mongoose.model<IOrderItem>("OrderItem", orderItemSchema);
