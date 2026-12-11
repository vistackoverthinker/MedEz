import mongoose from "mongoose";
import {
  resolveEffectiveUnitPrice,
  type CatalogueQuery,
  type ClientCatalogueItem
} from "@medez/shared";
import { ClientPricingModel } from "../../models/ClientPricing.js";
import { MedicineModel } from "../../models/Medicine.js";
import { MedicineBatchModel } from "../../models/MedicineBatch.js";

export async function listPermittedCatalogueForClient(
  clientId: string,
  query: CatalogueQuery
): Promise<{
  items: ClientCatalogueItem[];
  total: number;
  page: number;
  limit: number;
}> {
  const filter: Record<string, unknown> = { isActive: true };
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { sku: regex },
      { name: regex },
      { genericName: regex },
      { manufacturer: regex }
    ];
  }

  const medicines = await MedicineModel.find(filter)
    .select(
      "sku name genericName manufacturer dosageForm packSize unit hsnCode gstRate scheduleType mrp defaultSalePrice requiresColdChain"
    )
    .sort({ name: 1 })
    .lean();

  if (medicines.length === 0) {
    return { items: [], total: 0, page: query.page, limit: query.limit };
  }

  const medicineIds = medicines.map((m) => m._id);
  const now = new Date();

  const [pricingOverrides, batchStock] = await Promise.all([
    ClientPricingModel.find({
      clientId: new mongoose.Types.ObjectId(clientId),
      medicineId: { $in: medicineIds },
      isActive: true
    })
      .select("medicineId customPrice isActive")
      .lean(),
    MedicineBatchModel.aggregate<{ _id: mongoose.Types.ObjectId; sellableQuantity: number }>([
      {
        $match: {
          medicineId: { $in: medicineIds },
          isActive: true,
          expiryDate: { $gt: now },
          quantityAvailable: { $gt: 0 }
        }
      },
      {
        $project: {
          medicineId: 1,
          sellable: {
            $max: [0, { $subtract: ["$quantityAvailable", "$quantityReserved"] }]
          }
        }
      },
      {
        $group: {
          _id: "$medicineId",
          sellableQuantity: { $sum: "$sellable" }
        }
      }
    ])
  ]);

  const overrideMap = new Map<string, { customPrice: number; isActive: boolean }>();
  for (const p of pricingOverrides) {
    overrideMap.set(String(p.medicineId), {
      customPrice: p.customPrice,
      isActive: p.isActive
    });
  }

  const stockMap = new Map<string, number>();
  for (const s of batchStock) {
    stockMap.set(String(s._id), s.sellableQuantity);
  }

  let items: ClientCatalogueItem[] = medicines.map((m) => {
    const medId = String(m._id);
    const price = resolveEffectiveUnitPrice({
      defaultSalePrice: m.defaultSalePrice,
      override: overrideMap.get(medId)
    });
    const sellableQuantity = stockMap.get(medId) ?? 0;

    return {
      id: medId,
      sku: m.sku,
      name: m.name,
      genericName: m.genericName,
      manufacturer: m.manufacturer,
      dosageForm: m.dosageForm,
      packSize: m.packSize,
      unit: m.unit,
      hsnCode: m.hsnCode,
      gstRate: m.gstRate,
      scheduleType: m.scheduleType,
      mrp: m.mrp,
      unitPrice: price.unitPrice,
      baseSalePrice: price.baseSalePrice,
      isCustomPrice: price.isCustomPrice,
      requiresColdChain: m.requiresColdChain,
      sellableQuantity,
      inStock: sellableQuantity > 0
    };
  });

  if (query.inStockOnly) {
    items = items.filter((item) => item.inStock);
  }

  const total = items.length;
  const start = (query.page - 1) * query.limit;

  return {
    items: items.slice(start, start + query.limit),
    total,
    page: query.page,
    limit: query.limit
  };
}
