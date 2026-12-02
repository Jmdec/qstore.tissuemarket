// File: lib/discount-proxy.ts
// Same behaviour as app/api/admin/vouchers/route.ts, shared by the discount routes:
//   browser -> /api/admin/discount-campaigns  ->  Laravel {NEXT_PUBLIC_API_URL}/admin/discount-campaigns
// Auth: Bearer token read from the "auth_token" cookie.
import { NextRequest, NextResponse } from "next/server";

type Options = {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  /** Appended after /admin/discount-campaigns, e.g. "/12" */
  path?: string;
  /** Read the JSON body from the incoming request and forward it. */
  hasBody?: boolean;
};

export async function proxyDiscount(
  request: NextRequest,
  { method, path = "", hasBody = false }: Options,
) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const token = request.cookies.get("auth_token")?.value;

  if (!apiUrl) {
    return NextResponse.json(
      { message: "NEXT_PUBLIC_API_URL is not configured." },
      { status: 500 },
    );
  }

  if (!token) {
    return NextResponse.json(
      { message: "You need to be logged in." },
      { status: 401 },
    );
  }

  let body: unknown;
  if (hasBody) {
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid request." },
        { status: 400 },
      );
    }
  }

  let laravelResponse: Response;
  try {
    laravelResponse = await fetch(`${apiUrl}/admin/discount-campaigns${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(hasBody ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${token}`,
      },
      body: hasBody ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { message: "Could not reach the server. Please try again." },
      { status: 502 },
    );
  }

  if (laravelResponse.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const data = await laravelResponse.json().catch(() => ({}));
  return NextResponse.json(data, { status: laravelResponse.status });
}
