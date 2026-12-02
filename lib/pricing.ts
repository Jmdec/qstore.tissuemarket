import type { Product } from "@/types/product";

export type Pricing = {
  /** Price the customer actually pays (sale price while a discount is live). */
  current: number | null;
  /** Price to show struck through (base price on sale, or manual original price). */
  strike: number | null;
  /** Discount percent while a Bulk Discount is live, otherwise null. */
  percent: number | null;
};

export function getPricing(product: Product): Pricing {
  if (product.price == null) {
    return { current: null, strike: null, percent: null };
  }

  const onSale = product.salePrice != null && product.discountPercent != null;

  if (onSale) {
    return {
      current: product.salePrice as number,
      strike: product.price, // base price struck through
      percent: product.discountPercent as number,
    };
  }

  return {
    current: product.price,
    strike: product.originalPrice ?? null, // manual "original price" still works
    percent: null,
  };
}
