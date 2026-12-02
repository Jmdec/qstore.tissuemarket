// File: app/api/admin/discount-campaigns/[id]/route.ts
// PATCH  /api/admin/discount-campaigns/:id -> Laravel PATCH  /admin/discount-campaigns/:id
// DELETE /api/admin/discount-campaigns/:id -> Laravel DELETE /admin/discount-campaigns/:id
import { NextRequest } from "next/server";
import { proxyDiscount } from "@/lib/discount-proxy";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return proxyDiscount(request, {
    method: "PATCH",
    path: `/${encodeURIComponent(id)}`,
    hasBody: true,
  });
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return proxyDiscount(request, {
    method: "DELETE",
    path: `/${encodeURIComponent(id)}`,
  });
}
