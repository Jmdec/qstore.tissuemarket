import { NextResponse } from "next/server";

const UPSTREAM =
  process.env.CUSTOMERS_UPSTREAM_URL ??
  "https://infinitech-api14.site/api/customers";

export const revalidate = 60;

export async function GET() {
  try {
    const res = await fetch(UPSTREAM, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      console.error("[site-customers] upstream responded", res.status);
      return NextResponse.json(
        { success: false, data: [] },
        { status: res.status },
      );
    }

    return NextResponse.json(await res.json());
  } catch (err) {
    console.error("[site-customers] upstream fetch failed:", err);
    return NextResponse.json({ success: false, data: [] }, { status: 502 });
  }
}
