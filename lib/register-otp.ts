import crypto from "node:crypto";
import { cookies } from "next/headers";

export const REGISTER_OTP_COOKIE = "register_otp";
export const REGISTER_OTP_TTL_SECONDS = 10 * 60;
export const REGISTER_OTP_RESEND_SECONDS = 60;
export const REGISTER_OTP_MAX_ATTEMPTS = 5;

const KEY = crypto
  .createHash("sha256")
  .update(process.env.REGISTER_OTP_SECRET ?? "")
  .digest();

export type PendingRegistration = {
  id: string;
  email: string;
  otpHash: string;
  exp: number; // ms
  resendAt: number; // ms
  body: Record<string, unknown>; // original register payload, sent to Laravel after verification
};

function encrypt(obj: unknown): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", KEY, iv);
  const ct = Buffer.concat([
    cipher.update(JSON.stringify(obj), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]).toString("base64url");
}

function decrypt<T>(token: string): T | null {
  try {
    const raw = Buffer.from(token, "base64url");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      KEY,
      raw.subarray(0, 12),
    );
    decipher.setAuthTag(raw.subarray(12, 28));
    const pt = Buffer.concat([
      decipher.update(raw.subarray(28)),
      decipher.final(),
    ]);
    return JSON.parse(pt.toString("utf8")) as T;
  } catch {
    return null;
  }
}

function generateRegisterOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

function hashRegisterOtp(otp: string, id: string) {
  return crypto.createHmac("sha256", KEY).update(`${id}:${otp}`).digest("hex");
}

export function isRegisterOtpValid(otp: string, pending: PendingRegistration) {
  const a = Buffer.from(hashRegisterOtp(otp, pending.id));
  const b = Buffer.from(pending.otpHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Creates a new pending registration, sets the cookie, returns the plain OTP to email. */
export async function createRegisterOtpSession(
  email: string,
  body: Record<string, unknown>,
) {
  const otp = generateRegisterOtp();
  const id = crypto.randomUUID();

  const pending: PendingRegistration = {
    id,
    email,
    otpHash: hashRegisterOtp(otp, id),
    exp: Date.now() + REGISTER_OTP_TTL_SECONDS * 1000,
    resendAt: Date.now() + REGISTER_OTP_RESEND_SECONDS * 1000,
    body,
  };

  (await cookies()).set(REGISTER_OTP_COOKIE, encrypt(pending), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: REGISTER_OTP_TTL_SECONDS,
  });

  return otp;
}

export async function readRegisterOtpSession(): Promise<PendingRegistration | null> {
  const token = (await cookies()).get(REGISTER_OTP_COOKIE)?.value;
  if (!token) return null;
  const pending = decrypt<PendingRegistration>(token);
  if (!pending || pending.exp < Date.now()) return null;
  return pending;
}

export async function clearRegisterOtpSession() {
  (await cookies()).delete(REGISTER_OTP_COOKIE);
}

// Failed-attempt counter, in memory, keyed by session id.
// Fine on a single Node server. On serverless, swap for Redis/Upstash.
const g = globalThis as unknown as {
  __registerOtpAttempts?: Map<string, number>;
};
const attempts = (g.__registerOtpAttempts ??= new Map<string, number>());

export function bumpRegisterOtpAttempts(id: string) {
  const n = (attempts.get(id) ?? 0) + 1;
  attempts.set(id, n);
  return n;
}

export function clearRegisterOtpAttempts(id: string) {
  attempts.delete(id);
}
