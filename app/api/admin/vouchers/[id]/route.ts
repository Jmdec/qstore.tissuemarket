import { NextRequest, NextResponse } from "next/server";

// PUT    /api/admin/vouchers/:id -> Laravel PUT    /admin/vouchers/:id
// DELETE /api/admin/vouchers/:id -> Laravel DELETE /admin/vouchers/:id

// `params` is a Promise in Next 15 and a plain object in Next 14;
// awaiting it works for both.
type RouteContext = { params: Promise<{ id: string }> | { id: string } };

function getConfig(request: NextRequest) {
  return {
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
    token: request.cookies.get("auth_token")?.value,
  };
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const { apiUrl, token } = getConfig(request);
  const { id } = await context.params;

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
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request." }, { status: 400 });
  }

  let laravelResponse: Response;
  try {
    laravelResponse = await fetch(
      `${apiUrl}/admin/vouchers/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );
  } catch {
    return NextResponse.json(
      { message: "Could not reach the server. Please try again." },
      { status: 502 },
    );
  }

  const data = await laravelResponse.json().catch(() => ({}));
  return NextResponse.json(data, { status: laravelResponse.status });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { apiUrl, token } = getConfig(request);
  const { id } = await context.params;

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

  let laravelResponse: Response;
  try {
    laravelResponse = await fetch(
      `${apiUrl}/admin/vouchers/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );
  } catch {
    return NextResponse.json(
      { message: "Could not reach the server. Please try again." },
      { status: 502 },
    );
  }

  const data = await laravelResponse.json().catch(() => ({}));
  return NextResponse.json(data, { status: laravelResponse.status });
}
