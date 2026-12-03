// File: components/cookie-settings-link.tsx
"use client";

import { resetConsent } from "@/lib/consent";

// Put this in your footer next to the Privacy link:
//   <CookieSettingsLink className="text-sm hover:underline" />
export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" onClick={resetConsent} className={className}>
      Cookie settings
    </button>
  );
}
