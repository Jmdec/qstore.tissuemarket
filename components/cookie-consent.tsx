// File: components/cookie-consent.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getConsent, setConsent } from "@/lib/consent";

// Both buttons share one style on purpose: same size, weight and color,
// so neither choice is visually favored.
const CHOICE_CLASS =
  "border-[#006B3F] bg-white text-[#006B3F] hover:bg-[#006B3F] hover:text-white";

export function CookieConsent() {
  const [visible, setVisible] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Shows when there is no saved choice, and again whenever the footer
  // "Cookie settings" link clears it. Works on every page (mounted in the
  // root layout).
  React.useEffect(() => {
    const sync = () => setVisible(getConsent() === null);
    sync();
    window.addEventListener("consent-change", sync);
    return () => window.removeEventListener("consent-change", sync);
  }, []);

  if (!visible) return null;

  const choose = async (acceptAll: boolean) => {
    setSaving(true);
    await setConsent(acceptAll);
    setSaving(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-2xl border border-[#C6C8C5] bg-white p-4 shadow-lg sm:p-5"
    >
      <p className="font-display text-base font-semibold text-[#252927]">
        This website uses cookies
      </p>
      <p className="mt-1 text-sm text-[#252927]/80">
        We use essential cookies to make the site work. With your permission, we
        also use cookies to remember how you use the site and personalize your
        experience. You can change your choice anytime.{" "}
        <Link href="/privacy-policy" className="text-[#006B3F] underline">
          Read our privacy policy
        </Link>
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          size="sm"
          className={CHOICE_CLASS}
          disabled={saving}
          onClick={() => choose(false)}
        >
          Essential only
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={CHOICE_CLASS}
          disabled={saving}
          onClick={() => choose(true)}
        >
          Accept all
        </Button>
      </div>
    </div>
  );
}

export default CookieConsent;
