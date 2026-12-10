import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/lib/i18n";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { WelcMark } from "@/components/brand/WelcMark";

/**
 * Landing page for the emailed reset link. /auth/callback has already
 * exchanged the link's code for a session; without one the link was invalid.
 */
export default async function ResetPasswordPage() {
  const dict = await getDictionary();
  const t = dict.reset;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    // 2FA accounts verify their second factor before changing the password.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      redirect("/mfa?next=/reset-password");
    }
  }

  return (
    <div className="w-full max-w-sm space-y-8">
      <div className="space-y-2">
        <WelcMark className="h-12" />
        <h1 className="text-2xl font-bold tracking-tight">{t.newTitle}</h1>
        {user && <p className="text-sm text-muted-foreground">{t.newIntro}</p>}
      </div>

      {user ? (
        <ResetPasswordForm dict={dict} />
      ) : (
        <div className="space-y-4">
          <p role="alert" className="text-sm">
            {t.linkInvalid}
          </p>
          <Link
            href="/forgot-password"
            className="inline-block text-sm font-medium underline"
          >
            {t.requestNew}
          </Link>
        </div>
      )}
    </div>
  );
}
