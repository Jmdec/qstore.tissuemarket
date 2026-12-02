"use client";

import * as React from "react";
import type { Product } from "@/types/product";

// The cart only ever needs these fields to render (see cart-sheet.tsx) —
// pulling in the full Product shape forces every caller to fabricate
// filler values it doesn't have (e.g. rebuilding a cart line from an
// order record, which only stores id/name/price/image/brand).
//
// `price` is always the BASE price. While a Bulk Discount is live the API
// also sends `salePrice` / `discountPercent` (see DiscountPricing on the
// Laravel side). Use unitPrice() to get what the customer actually pays.
export type CartProduct = Pick<
  Product,
  "id" | "name" | "price" | "image" | "brand"
> & {
  salePrice?: number | null;
  discountPercent?: number | null;
};

export type CartLine = {
  product: CartProduct;
  qty: number;
};

// The per-unit price the customer pays: the sale price if one is live,
// otherwise the base price. Lines saved in localStorage before bulk
// discounts existed have no salePrice, so they safely fall back to price.
export function unitPrice(
  product: Pick<CartProduct, "price" | "salePrice">,
): number {
  return product.salePrice != null && product.salePrice < product.price
    ? product.salePrice
    : product.price;
}

export function isOnSale(
  product: Pick<CartProduct, "price" | "salePrice">,
): boolean {
  return unitPrice(product) < product.price;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

type CartContextValue = {
  lines: CartLine[];
  addItem: (product: CartProduct, qty?: number) => void;
  removeItem: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  count: number;
  // What the customer pays for the items (sale prices applied).
  subtotal: number;
  // Same items at base prices, before any bulk discount.
  originalSubtotal: number;
  // originalSubtotal - subtotal (0 when nothing is on sale).
  savings: number;
};

const CartContext = React.createContext<CartContextValue | null>(null);

// Guests get their own bucket, separate from any logged-in user's cart.
const GUEST_KEY = "cart:guest";

function storageKeyFor(userId: string | null) {
  return userId ? `cart:user:${userId}` : GUEST_KEY;
}

function loadLines(key: string): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({
  children,
  userId = null,
}: {
  children: React.ReactNode;
  // Pass the current logged-in user's id, or null/undefined for a guest.
  userId?: string | null;
}) {
  const storageKey = storageKeyFor(userId);

  // IMPORTANT: always starts empty — server has no localStorage, so this
  // must match that exactly on first render. The real cart is loaded
  // client-side in the effect below, after hydration is done.
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [hydrated, setHydrated] = React.useState(false);

  // Keep track of which key we last loaded, so we can detect a user switch.
  const currentKeyRef = React.useRef<string | null>(null);

  // Load the cart from localStorage once mounted (client-only), and again
  // whenever the active user changes (login/logout swaps storage keys).
  React.useEffect(() => {
    if (currentKeyRef.current !== storageKey) {
      currentKeyRef.current = storageKey;
      setLines(loadLines(storageKey));
      setHydrated(true);
    }
  }, [storageKey]);

  const isFirstPersist = React.useRef(true);

  React.useEffect(() => {
    // Don't persist until we've actually loaded the real cart at least
    // once — otherwise this would immediately overwrite localStorage
    // with an empty array on mount, before the load effect above runs.
    if (!hydrated) return;
    if (isFirstPersist.current) {
      isFirstPersist.current = false;
      return;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(lines));
    } catch {
      // Storage can fail (quota, private mode, etc.) — cart still works
      // in-memory for the current session even if persistence fails.
    }
  }, [lines, storageKey, hydrated]);

  // qty defaults to 1 (normal "add to cart" click). Callers that need to
  // add a specific quantity in one shot — e.g. "buy again" on a past
  // order — pass it explicitly.
  //
  // If the item is already in the cart we also refresh its stored prices,
  // so re-adding after a discount starts/ends picks up the current price.
  const addItem = React.useCallback((product: CartProduct, qty: number = 1) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        return prev.map((l) =>
          l.product.id === product.id
            ? { ...l, product: { ...l.product, ...product }, qty: l.qty + qty }
            : l,
        );
      }
      return [...prev, { product, qty }];
    });
  }, []);

  const removeItem = React.useCallback((id: string) => {
    setLines((prev) => prev.filter((l) => l.product.id !== id));
  }, []);

  const setQty = React.useCallback((id: string, qty: number) => {
    setLines((prev) =>
      prev.map((l) =>
        l.product.id === id ? { ...l, qty: Math.max(1, qty) } : l,
      ),
    );
  }, []);

  const clear = React.useCallback(() => setLines([]), []);

  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const subtotal = round2(
    lines.reduce((sum, l) => sum + l.qty * unitPrice(l.product), 0),
  );
  const originalSubtotal = round2(
    lines.reduce((sum, l) => sum + l.qty * l.product.price, 0),
  );
  const savings = round2(originalSubtotal - subtotal);

  return (
    <CartContext.Provider
      value={{
        lines,
        addItem,
        removeItem,
        setQty,
        clear,
        count,
        subtotal,
        originalSubtotal,
        savings,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = React.useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
