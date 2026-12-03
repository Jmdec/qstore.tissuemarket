import { NextResponse } from "next/server";
import { sendRegisterOtpEmail } from "@/lib/register-otp-email";
import {
  createRegisterOtpSession,
  readRegisterOtpSession,
  REGISTER_OTP_RESEND_SECONDS,
  REGISTER_OTP_TTL_SECONDS,
} from "@/lib/register-otp";

export async function POST() {
  const pending = await readRegisterOtpSession();
  if (!pending) {
    return NextResponse.json(
      { message: "Your registration has expired. Please start again." },
      { status: 422 },
    );
  }

  const wait = Math.ceil((pending.resendAt - Date.now()) / 1000);
  if (wait > 0) {
    return NextResponse.json(
      {
        message: "Please wait before requesting another code.",
        retry_after: wait,
      },
      { status: 429 },
    );
  }

  try {
    // New session id = new OTP and a fresh attempt counter.
    const otp = await createRegisterOtpSession(pending.email, pending.body);
    await sendRegisterOtpEmail(
      pending.email,
      otp,
      REGISTER_OTP_TTL_SECONDS / 60,
    );
  } catch (e) {
    console.error("Failed to resend register OTP", e);
    return NextResponse.json(
      {
        message: "We could not send the verification email. Please try again.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    message: "A new code has been sent.",
    resend_in: REGISTER_OTP_RESEND_SECONDS,
  });
}
