// File: app/api/personalization/[...path]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";

// Laravel base URL, e.g. https://api.quantapaper.com (no trailing slash).
const API = process.env.LARAVEL_API_URL!;

// Optional: name of the httpOnly cookie that holds your login token.
// If set, it is forwarded to Laravel as "Authorization: Bearer <token>".
// Use the same cookie name your /api/orders route reads.
const AUTH_COOKIE = process.env.AUTH_COOKIE_NAME;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// action -> allowed method
const ROUTES: Record<string, string> = {
  consent: "POST",
  track: "POST",
  interests: "GET",
  data: "DELETE",
};

const VISITOR_COOKIE = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

function hasConsent(req: NextRequest) {
  try {
    const raw = req.cookies.get("cookie_consent")?.value;
    return (
      !!raw && JSON.parse(decodeURIComponent(raw)).personalization === true
    );
  } catch {
    return false;
  }
}

function authHeaders(req: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {};

  const bearer = req.headers.get("authorization");
  if (bearer) headers.authorization = bearer;

  if (!bearer && AUTH_COOKIE) {
    const token = req.cookies.get(AUTH_COOKIE)?.value;
    if (token) headers.authorization = `Bearer ${token}`;
  }

  // Session-cookie setups (Sanctum SPA mode) need the cookies forwarded.
  const cookie = req.headers.get("cookie");
  if (cookie) headers.cookie = cookie;

  return headers;
}

async function handle(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path } = await ctx.params;
  const action = path.join("/");

  if (!(action in ROUTES)) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  if (ROUTES[action] !== req.method) {
    return NextResponse.json(
      { message: "Method not allowed" },
      { status: 405 },
    );
  }

  const consented = hasConsent(req);

  // Tracking and reading interests only happen with consent.
  if (!consented && (action === "track" || action === "interests")) {
    return action === "interests"
      ? NextResponse.json({ scores: {} })
      : new NextResponse(null, { status: 204 });
  }

  const cookieId = req.cookies.get("visitor_id")?.value;
  const existingId = cookieId && UUID_RE.test(cookieId) ? cookieId : null;
  const visitorId = existingId ?? randomUUID();

  const hasBody = req.method === "POST";
  const body = hasBody ? await req.text() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(`${API}/api/personalization/${action}`, {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Visitor-Id": visitorId,
        ...authHeaders(req),
      },
      body,
      cache: "no-store",
    });
  } catch {
    // Personalization is optional: never break the shop if Laravel is down.
    return action === "interests"
      ? NextResponse.json({ scores: {} })
      : new NextResponse(null, { status: 204 });
  }

  const out =
    upstream.status === 204
      ? new NextResponse(null, { status: 204 })
      : new NextResponse(await upstream.text(), {
          status: upstream.status,
          headers: { "Content-Type": "application/json" },
        });

  if (!upstream.ok) return out;

  // The visitor_id cookie exists only while the visitor has consented.
  if (action === "consent") {
    let accepted = false;
    try {
      accepted = JSON.parse(body ?? "{}").personalization === true;
    } catch {
      accepted = false;
    }
    if (accepted) out.cookies.set("visitor_id", visitorId, VISITOR_COOKIE);
    else out.cookies.delete("visitor_id");
  } else if (action === "data") {
    out.cookies.delete("visitor_id");
  } else if (!existingId) {
    out.cookies.set("visitor_id", visitorId, VISITOR_COOKIE);
  }

  return out;
}

export { handle as GET, handle as POST, handle as DELETE };
