import { create } from "zustand";
import type { ClientCatalogueItem } from "@medez/shared";

export interface CartItem {
  medicineId: string;
  sku: string;
  name: string;
  genericName: string;
  packSize: string;
  unit: string;
  gstRate: number;
  unitPrice: number;
  isCustomPrice: boolean;
  maxAvailable: number;
  quantity: number;
}

interface CartState {
  items: CartItem[];
  addItem: (med: ClientCatalogueItem, quantity: number) => void;
  updateQuantity: (medicineId: string, quantity: number) => void;
  removeItem: (medicineId: string) => void;
  clearCart: () => void;
}

// Cart is strictly non-deducting until order submission & distributor confirmation.
export const useCartStore = create<CartState>((set) => ({
  items: [],

  addItem: (med, quantity) =>
    set((state) => {
      const safeQty = Math.max(1, Math.min(quantity, med.sellableQuantity));
      const existing = state.items.find((i) => i.medicineId === med.id);
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.medicineId === med.id
              ? {
                  ...i,
                  unitPrice: med.unitPrice,
                  isCustomPrice: med.isCustomPrice,
                  maxAvailable: med.sellableQuantity,
                  quantity: Math.min(med.sellableQuantity, i.quantity + safeQty)
                }
              : i
          )
        };
      }
      return {
        items: [
          ...state.items,
          {
            medicineId: med.id,
            sku: med.sku,
            name: med.name,
            genericName: med.genericName,
            packSize: med.packSize,
            unit: med.unit,
            gstRate: med.gstRate,
            unitPrice: med.unitPrice,
            isCustomPrice: med.isCustomPrice,
            maxAvailable: med.sellableQuantity,
            quantity: safeQty
          }
        ]
      };
    }),

  updateQuantity: (medicineId, quantity) =>
    set((state) => ({
      items:
        quantity <= 0
          ? state.items.filter((i) => i.medicineId !== medicineId)
          : state.items.map((i) =>
              i.medicineId === medicineId
                ? { ...i, quantity: Math.min(i.maxAvailable, Math.max(1, quantity)) }
                : i
            )
    })),

  removeItem: (medicineId) =>
    set((state) => ({
      items: state.items.filter((i) => i.medicineId !== medicineId)
    })),

  clearCart: () => set({ items: [] })
}));
