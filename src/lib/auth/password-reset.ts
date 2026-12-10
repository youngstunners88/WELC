/**
 * Pure helpers for the forgot-password / reset-password flow. Kept free of
 * Next.js and Supabase imports so they can be unit-tested directly.
 *
 * Flow:
 *   /forgot-password  → requestPasswordReset() → Supabase emails a link to
 *   /auth/callback?next=/reset-password&code=…  → session exchanged →
 *   /reset-password   → updatePassword()
 */

/** Paths /auth/callback and /mfa may send a user on to via `?next=`. */
const ALLOWED_NEXT_PATHS = ["/reset-password"] as const;
export type AllowedNextPath = (typeof ALLOWED_NEXT_PATHS)[number];

/**
 * Return `raw` only if it is exactly one of the allow-listed internal paths.
 * Anything else (absolute URLs, `//evil.com`, other paths, query strings)
 * yields null, so `?next=` can never become an open redirect.
 */
export function safeNextPath(raw: string | null | undefined): AllowedNextPath | null {
  if (!raw) return null;
  return (ALLOWED_NEXT_PATHS as readonly string[]).includes(raw)
    ? (raw as AllowedNextPath)
    : null;
}

/** Same minimum as the signup form; 72 is bcrypt's (and Supabase's) input limit. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

export type PasswordProblem = "tooShort" | "tooLong" | "mismatch";

export function validateNewPassword(
  password: string,
  confirm: string
): PasswordProblem | null {
  if (password.length < PASSWORD_MIN) return "tooShort";
  // Byte length, not character length: Korean characters are 3 bytes in UTF-8.
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) return "tooLong";
  if (password !== confirm) return "mismatch";
  return null;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Loose shape check only; Supabase is the real validator. */
export function looksLikeEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Where the emailed link should land. The origin is the deployment the user
 * is on (so preview domains work); Supabase additionally refuses any
 * redirect URL not on the project's Redirect URLs allow-list.
 */
export function resetRedirectUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/auth/callback?next=/reset-password`;
}

/**
 * The origin of the current request, from the Host header, falling back to
 * the configured app URL. Only http(s) hosts made of hostname characters are
 * accepted.
 */
export function requestOrigin(
  host: string | null,
  proto: string | null,
  fallback: string
): string {
  if (host && /^[a-z0-9.-]+(:\d+)?$/i.test(host)) {
    const scheme = proto === "http" ? "http" : "https";
    return `${scheme}://${host}`;
  }
  return fallback;
}
