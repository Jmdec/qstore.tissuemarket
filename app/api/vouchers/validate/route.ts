import { NextRequest, NextResponse } from "next/server";

// POST /api/vouchers/validate  { code, subtotal }
// Forwards to Laravel's POST /vouchers/validate using the customer's
// auth cookie. Returns { code, discount } or a 422 with { message }.
export async function POST(request: NextRequest) {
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
      { message: "Please log in to use a voucher." },
      { status: 401 },
    );
  }

  let body: { code?: unknown; subtotal?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request." }, { status: 400 });
  }

  let laravelResponse: Response;
  try {
    laravelResponse = await fetch(`${apiUrl}/vouchers/validate`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      // Only forward the two fields the backend expects.
      body: JSON.stringify({
        code: body.code,
        subtotal: body.subtotal,
      }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { message: "Could not reach the server. Please try again." },
      { status: 502 },
    );
  }

  const data = await laravelResponse.json().catch(() => ({}));

  return NextResponse.json(data, { status: laravelResponse.status });
}
