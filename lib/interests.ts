// File: lib/interests.ts
import type { Product } from "@/types/product";
import { getConsent } from "@/lib/consent";

export type Scorer = (p: Pick<Product, "category" | "brand">) => number;
export type EventType = "view" | "add_to_cart";

// Fire-and-forget: tracking must never block or break the UI.
export function recordEvent(
  product: Pick<Product, "id" | "category" | "brand">,
  type: EventType,
) {
  if (typeof window === "undefined") return;
  if (!getConsent()?.personalization) return;

  fetch("/api/personalization/track", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      product_id: String(product.id),
      category: product.category,
      brand: product.brand,
      type,
    }),
  }).catch(() => {});
}

// Returns null when there is no consent or no history, so callers fall
// back to the default product order.
export async function fetchScorer(): Promise<Scorer | null> {
  if (!getConsent()?.personalization) return null;

  try {
    const res = await fetch("/api/personalization/interests", {
      cache: "no-store",
    });
    if (!res.ok) return null;

    const { scores } = (await res.json()) as {
      scores: Record<string, number>;
    };
    if (!scores || Object.keys(scores).length === 0) return null;

    return (p) =>
      (scores[`cat:${p.category}`] ?? 0) +
      (scores[`brand:${p.brand}`] ?? 0) * 0.5;
  } catch {
    return null;
  }
}
