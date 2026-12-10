"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { isPasswordPwned } from "@/lib/security/pwned-password";
import {
  looksLikeEmail,
  normalizeEmail,
  requestOrigin,
  resetRedirectUrl,
  validateNewPassword,
  type PasswordProblem,
} from "@/lib/auth/password-reset";
import type { Role } from "@/lib/constants";

export type ResetRequestError = "invalidEmail" | "rateLimited";
export type UpdatePasswordError =
  | PasswordProblem
  | "expired"
  | "mfa"
  | "pwned"
  | "samePassword"
  | "rateLimited"
  | "failed";

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/**
 * Email a password-reset link. Always answers the same way whether or not the
 * account exists, so this can't be used to discover who has an account.
 */
export async function requestPasswordReset(
  rawEmail: string
): Promise<{ ok: true } | { error: ResetRequestError }> {
  const email = normalizeEmail(rawEmail);
  if (!looksLikeEmail(email)) return { error: "invalidEmail" };

  // Generous limits (see CLAUDE.md on lock-outs): 5 per address per hour
  // stops someone flooding one inbox; 20 per IP per 15 min allows a shared
  // school network. Supabase also caps outgoing auth emails itself.
  const ip = await clientIp();
  const perEmail = rateLimit(`reset:${ip}:${email}`, 5, 60 * 60_000);
  const perIp = rateLimit(`reset-ip:${ip}`, 20, 15 * 60_000);
  if (!perEmail.ok || !perIp.ok) return { error: "rateLimited" };

  const h = await headers();
  const origin = requestOrigin(
    h.get("x-forwarded-host") ?? h.get("host"),
    h.get("x-forwarded-proto"),
    process.env.NEXT_PUBLIC_APP_URL ?? "https://welc-academy.vercel.app"
  );

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: resetRedirectUrl(origin),
  });
  // Supabase's own email rate limit is the one failure worth telling the
  // user about; anything else is reported as success (no account probing).
  if (error && error.status === 429) return { error: "rateLimited" };
  return { ok: true };
}

/**
 * Set a new password for the signed-in user. Reached from the emailed link,
 * which /auth/callback has already exchanged for a session.
 */
export async function updatePassword(
  password: string,
  confirm: string
): Promise<{ ok: true; home: string } | { error: UpdatePasswordError }> {
  const problem = validateNewPassword(password, confirm);
  if (problem) return { error: problem };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "expired" };

  const { ok } = rateLimit(`pw-update:${user.id}`, 10, 15 * 60_000);
  if (!ok) return { error: "rateLimited" };

  // An account with 2FA must pass its second factor first: an emailed link
  // alone must not be enough to take over a 2FA-protected account.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    return { error: "mfa" };
  }

  // Same leaked-password rule as signup (fails open if HIBP is unreachable).
  const pwned = await isPasswordPwned(password);
  if (pwned.pwned) return { error: "pwned" };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "samePassword" };
    return { error: "failed" };
  }

  // Sign out every other session, so whoever knew the old password is cut
  // off. Best-effort: the password has already changed.
  await supabase.auth.signOut({ scope: "others" }).catch(() => undefined);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single<{ role: Role }>();

  await logAudit(supabase, "auth.password_reset", "user", user.id, {
    role: profile?.role ?? null,
  });

  const home =
    profile?.role === "owner"
      ? "/owner"
      : profile?.role === "teacher"
        ? "/teacher"
        : "/student/classes";
  return { ok: true, home };
}
