import type { GstRate } from "../constants/domain.js";

export interface GstCalculationInput {
  taxableAmount: number;
  gstRate: GstRate | number;
  supplierStateCode: string;
  buyerStateCode: string;
}

export interface GstCalculationBreakdown {
  taxableAmount: number;
  gstRate: number;
  isIntraState: boolean;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTaxAmount: number;
  totalAmount: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateGstBreakdown(input: GstCalculationInput): GstCalculationBreakdown {
  const taxableAmount = roundMoney(Math.max(0, input.taxableAmount));
  const gstRate = Math.max(0, input.gstRate);
  const isIntraState = input.supplierStateCode.trim() === input.buyerStateCode.trim();
  const totalTaxAmount = roundMoney((taxableAmount * gstRate) / 100);

  if (isIntraState) {
    const halfRate = gstRate / 2;
    const cgstAmount = roundMoney(totalTaxAmount / 2);
    const sgstAmount = roundMoney(totalTaxAmount - cgstAmount);
    return {
      taxableAmount,
      gstRate,
      isIntraState: true,
      cgstRate: halfRate,
      sgstRate: halfRate,
      igstRate: 0,
      cgstAmount,
      sgstAmount,
      igstAmount: 0,
      totalTaxAmount: roundMoney(cgstAmount + sgstAmount),
      totalAmount: roundMoney(taxableAmount + cgstAmount + sgstAmount)
    };
  }

  return {
    taxableAmount,
    gstRate,
    isIntraState: false,
    cgstRate: 0,
    sgstRate: 0,
    igstRate: gstRate,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: totalTaxAmount,
    totalTaxAmount,
    totalAmount: roundMoney(taxableAmount + totalTaxAmount)
  };
}
