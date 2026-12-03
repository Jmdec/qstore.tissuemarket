import { NextRequest, NextResponse } from "next/server";
import {
  bumpRegisterOtpAttempts,
  clearRegisterOtpAttempts,
  clearRegisterOtpSession,
  isRegisterOtpValid,
  readRegisterOtpSession,
  REGISTER_OTP_COOKIE,
  REGISTER_OTP_MAX_ATTEMPTS,
} from "@/lib/register-otp";

export async function POST(request: NextRequest) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const internalSecret = process.env.INTERNAL_API_SECRET;

  if (!apiUrl || !internalSecret) {
    return NextResponse.json(
      { message: "Server is not configured." },
      { status: 500 },
    );
  }

  let payload: { email?: string; otp?: string };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body." },
      { status: 400 },
    );
  }

  const pending = await readRegisterOtpSession();
  if (
    !pending ||
    pending.email !==
      String(payload.email ?? "")
        .trim()
        .toLowerCase()
  ) {
    return NextResponse.json(
      { message: "This code has expired. Please register again." },
      { status: 422 },
    );
  }

  if (!/^\d{6}$/.test(payload.otp ?? "")) {
    return NextResponse.json(
      { message: "Enter the 6-digit code." },
      { status: 422 },
    );
  }

  if (bumpRegisterOtpAttempts(pending.id) > REGISTER_OTP_MAX_ATTEMPTS) {
    await clearRegisterOtpSession();
    return NextResponse.json(
      { message: "Too many incorrect attempts. Please register again." },
      { status: 429 },
    );
  }

  if (!isRegisterOtpValid(payload.otp!, pending)) {
    return NextResponse.json({ message: "Incorrect code." }, { status: 422 });
  }

  // Code is correct: create the account in Laravel (server-to-server).
  let laravelResponse: Response;
  try {
    laravelResponse = await fetch(`${apiUrl}/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Internal-Key": internalSecret,
      },
      body: JSON.stringify(pending.body),
      cache: "no-store",
    });
  } catch {
    // Keep the session so the user can retry the same code.
    return NextResponse.json(
      { message: "Could not reach the server. Please try again." },
      { status: 502 },
    );
  }

  const data = await laravelResponse.json().catch(() => ({}));

  clearRegisterOtpAttempts(pending.id);

  if (!laravelResponse.ok) {
    // e.g. 422 because the email/phone was taken in the meantime
    await clearRegisterOtpSession();
    return NextResponse.json(data, { status: laravelResponse.status });
  }

  const response = NextResponse.json(
    { message: data.message, user: data.user },
    { status: laravelResponse.status },
  );

  // Registration is done, so drop the pending-registration cookie.
  response.cookies.delete(REGISTER_OTP_COOKIE);

  // Store the Sanctum token server-side in an httpOnly cookie.
  if (data.token) {
    response.cookies.set("auth_token", data.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
  }

  return response;
}
