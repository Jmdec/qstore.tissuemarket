// Base URL of the Laravel backend, without a trailing slash.
export function getApiUrl(): string {
  const url =
    process.env.API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:8000";
  return url.replace(/\/+$/, "");
}
