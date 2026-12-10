import Link from "next/link";
import { getDictionary } from "@/lib/i18n";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { WelcMark } from "@/components/brand/WelcMark";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const dict = await getDictionary();
  const t = dict.reset;

  return (
    <div className="w-full max-w-sm space-y-8">
      <div className="space-y-2">
        <WelcMark className="h-12" />
        <h1 className="text-2xl font-bold tracking-tight">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
      </div>

      {error === "link" && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
        >
          {t.linkInvalid}
        </p>
      )}

      <ForgotPasswordForm dict={dict} />

      <p className="text-center text-sm">
        <Link href="/login" className="text-muted-foreground underline hover:text-foreground">
          {t.backToLogin}
        </Link>
      </p>
    </div>
  );
}
