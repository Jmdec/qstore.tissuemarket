// File: lib/consent.ts
export type Consent = {
  personalization: boolean;
  version: number;
  at: string;
};

const COOKIE = "cookie_consent";

// Bump this when your privacy policy changes, to ask everyone again.
export const POLICY_VERSION = 1;

export function getConsent(): Consent | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )cookie_consent=([^;]*)/);
  if (!match) return null;
  try {
    const c = JSON.parse(decodeURIComponent(match[1])) as Consent;
    return c.version === POLICY_VERSION ? c : null;
  } catch {
    return null;
  }
}

// Saves the choice in a cookie, records it on the server (proof of
// consent), then tells the rest of the app. Declining also makes the
// server erase any data it holds for this visitor.
export async function setConsent(personalization: boolean) {
  const value: Consent = {
    personalization,
    version: POLICY_VERSION,
    at: new Date().toISOString(),
  };
  document.cookie = `${COOKIE}=${encodeURIComponent(
    JSON.stringify(value),
  )}; path=/; max-age=${60 * 60 * 24 * 180}; SameSite=Lax`;

  try {
    await fetch("/api/personalization/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ personalization, policy_version: POLICY_VERSION }),
    });
  } catch {
    // The choice still applies in this browser if the request fails.
  }

  window.dispatchEvent(new Event("consent-change"));
}

// Removes the saved choice so the banner shows again (footer link).
export function resetConsent() {
  document.cookie = `${COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  window.dispatchEvent(new Event("consent-change"));
}
