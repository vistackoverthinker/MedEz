import type { BatchStatus, StockStatus } from "../constants/domain.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getBatchStatus(
  expiryDate: Date | string,
  quantityAvailable: number,
  nearExpiryDays: number,
  referenceDate: Date = new Date()
): BatchStatus {
  const expiry = typeof expiryDate === "string" ? new Date(expiryDate) : expiryDate;
  if (quantityAvailable <= 0) {
    return "depleted";
  }
  if (expiry.getTime() <= referenceDate.getTime()) {
    return "expired";
  }
  const nearExpiryCutoff = referenceDate.getTime() + nearExpiryDays * MS_PER_DAY;
  if (expiry.getTime() <= nearExpiryCutoff) {
    return "near_expiry";
  }
  return "healthy";
}

export function getDaysUntilExpiry(
  expiryDate: Date | string,
  referenceDate: Date = new Date()
): number {
  const expiry = typeof expiryDate === "string" ? new Date(expiryDate) : expiryDate;
  return Math.ceil((expiry.getTime() - referenceDate.getTime()) / MS_PER_DAY);
}

export function getMedicineStockStatus(
  sellableQuantity: number,
  lowStockThreshold: number
): StockStatus {
  if (sellableQuantity <= 0) {
    return "out_of_stock";
  }
  if (sellableQuantity <= lowStockThreshold) {
    return "low_stock";
  }
  return "in_stock";
}
