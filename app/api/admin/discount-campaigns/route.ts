// File: app/api/admin/discount-campaigns/route.ts
// GET  /api/admin/discount-campaigns -> Laravel GET  /admin/discount-campaigns
// POST /api/admin/discount-campaigns -> Laravel POST /admin/discount-campaigns
import { NextRequest } from "next/server";
import { proxyDiscount } from "@/lib/discount-proxy";

export async function GET(request: NextRequest) {
  return proxyDiscount(request, { method: "GET" });
}

export async function POST(request: NextRequest) {
  return proxyDiscount(request, { method: "POST", hasBody: true });
}
