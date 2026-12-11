export interface EffectivePriceInput {
  defaultSalePrice: number;
  override?: {
    customPrice: number;
    isActive: boolean;
  } | null;
}

export interface EffectivePriceResult {
  unitPrice: number;
  isCustomPrice: boolean;
  baseSalePrice: number;
}

export function resolveEffectiveUnitPrice(input: EffectivePriceInput): EffectivePriceResult {
  const baseSalePrice = Number(input.defaultSalePrice.toFixed(2));
  if (input.override && input.override.isActive) {
    return {
      unitPrice: Number(input.override.customPrice.toFixed(2)),
      isCustomPrice: true,
      baseSalePrice
    };
  }
  return {
    unitPrice: baseSalePrice,
    isCustomPrice: false,
    baseSalePrice
  };
}
