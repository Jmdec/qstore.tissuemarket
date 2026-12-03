import { NextRequest, NextResponse } from "next/server";
import { sendRegisterOtpEmail } from "@/lib/register-otp-email";
import {
  createRegisterOtpSession,
  REGISTER_OTP_RESEND_SECONDS,
  REGISTER_OTP_TTL_SECONDS,
} from "@/lib/register-otp";

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body." },
      { status: 400 },
    );
  }

  const {
    first_name,
    last_name,
    email,
    phone,
    password,
    password_confirmation,
  } = body as Record<string, string | undefined>;

  const errors: Record<string, string[]> = {};
  if (!first_name?.trim()) errors.first_name = ["First name is required."];
  if (!last_name?.trim()) errors.last_name = ["Last name is required."];
  if (!email || !/^\S+@\S+\.\S+$/.test(email))
    errors.email = ["A valid email is required."];
  if (!phone || !/^\d{1,15}$/.test(phone))
    errors.phone = ["A valid phone number is required."];
  if (!password || password.length < 8)
    errors.password = ["Password must be at least 8 characters."];
  else if (password !== password_confirmation)
    errors.password = ["Passwords do not match."];

  if (Object.keys(errors).length) {
    return NextResponse.json(
      { message: "Validation failed.", errors },
      { status: 422 },
    );
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  try {
    const otp = await createRegisterOtpSession(normalizedEmail, {
      first_name: first_name!.trim(),
      last_name: last_name!.trim(),
      email: normalizedEmail,
      phone,
      password,
      password_confirmation,
    });

    await sendRegisterOtpEmail(
      normalizedEmail,
      otp,
      REGISTER_OTP_TTL_SECONDS / 60,
    );
  } catch (e) {
    console.error("Failed to send register OTP", e);
    return NextResponse.json(
      {
        message: "We could not send the verification email. Please try again.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    message: "We sent a 6-digit code to your email.",
    requires_verification: true,
    email: normalizedEmail,
    resend_in: REGISTER_OTP_RESEND_SECONDS,
  });
}
