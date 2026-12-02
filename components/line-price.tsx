// File: components/line-price.tsx
import { formatPHP } from "@/lib/utils";
import { isOnSale, unitPrice, type CartProduct } from "@/context/cart-context";

// Line total for one cart row. While a Bulk Discount is live it shows the
// sale total with the original total struck through underneath, and
// (optionally) a "-10%" badge next to it.
export function LinePrice({
  product,
  qty,
  className = "",
  showPercent = false,
}: {
  product: CartProduct;
  qty: number;
  className?: string;
  showPercent?: boolean;
}) {
  const onSale = isOnSale(product);

  // Prefer the percent the API sent; otherwise work it out from the prices.
  const percent =
    product.discountPercent ??
    Math.round((1 - unitPrice(product) / product.price) * 100);

  return (
    <span
      className={`inline-flex flex-col items-end leading-tight ${className}`}
    >
      <span>{formatPHP(unitPrice(product) * qty)}</span>
      {onSale && (
        <span className="mt-0.5 flex items-center gap-1">
          <span className="text-[10px] font-normal text-muted-foreground line-through">
            {formatPHP(product.price * qty)}
          </span>
          {showPercent && percent > 0 && (
            <span className="rounded bg-yellow-300 px-1 py-px text-[10px] font-semibold text-moss-950">
              -{percent}%
            </span>
          )}
        </span>
      )}
    </span>
  );
}
