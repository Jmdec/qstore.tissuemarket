"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  email: string;
  initialCooldown?: number;
  onVerified: () => void;
  onBack: () => void;
};

export function RegisterOtpStep({
  email,
  initialCooldown = 60,
  onVerified,
  onBack,
}: Props) {
  const [otp, setOtp] = React.useState("");
  const [cooldown, setCooldown] = React.useState(initialCooldown);
  const [verifying, setVerifying] = React.useState(false);
  const [resending, setResending] = React.useState(false);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) return;
    setVerifying(true);
    try {
      const res = await fetch("/api/auth/register/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message ?? "Verification failed.");
        setOtp("");
        return;
      }
      toast.success("Email verified, welcome!");
      onVerified();
    } catch {
      toast.error("Could not reach the server. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      const res = await fetch("/api/auth/register/resend-otp", {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.retry_after) setCooldown(data.retry_after);
        toast.error(data.message ?? "Could not resend the code.");
        return;
      }
      setCooldown(data.resend_in ?? 60);
      setOtp("");
      toast.success("A new code has been sent.");
    } catch {
      toast.error("Could not reach the server. Please try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={verify} className="space-y-4">
      <div className="space-y-1 text-center">
        <h3 className="text-lg font-semibold">Verify your email</h3>
        <p className="text-sm text-muted-foreground">
          Enter the 6-digit code we sent to{" "}
          <span className="font-medium text-foreground">{email}</span>.
        </p>
      </div>

      <Input
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        autoFocus
        className="text-center text-2xl tracking-[0.5em]"
      />

      <Button
        type="submit"
        className="w-full"
        disabled={otp.length !== 6 || verifying}
      >
        {verifying ? "Verifying..." : "Verify & create account"}
      </Button>

      <div className="flex items-center justify-between text-sm">
        <button
          type="button"
          onClick={onBack}
          className="text-muted-foreground hover:underline"
        >
          Back
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0 || resending}
          className="font-medium text-moss-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </form>
  );
}
