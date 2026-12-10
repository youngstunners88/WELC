"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updatePassword } from "@/app/(auth)/forgot-password/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_MIN } from "@/lib/auth/password-reset";
import type { Dictionary } from "@/lib/i18n";

export function ResetPasswordForm({ dict }: { dict: Dictionary }) {
  const t = dict.reset;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function onSubmit(formData: FormData) {
    const password = String(formData.get("password") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    startTransition(async () => {
      const result = await updatePassword(password, confirm);
      if ("error" in result) {
        if (result.error === "mfa") {
          router.replace("/mfa?next=/reset-password");
          return;
        }
        if (result.error === "expired") {
          router.replace("/forgot-password?error=link");
          return;
        }
        toast.error(t.errors[result.error]);
        return;
      }
      toast.success(t.saved);
      router.replace(result.home);
      router.refresh();
    });
  }

  return (
    <form action={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="password">{t.newPassword}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={PASSWORD_MIN}
          autoComplete="new-password"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">{t.confirmPassword}</Label>
        <Input
          id="confirm"
          name="confirm"
          type="password"
          required
          minLength={PASSWORD_MIN}
          autoComplete="new-password"
        />
      </div>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? dict.common.loading : t.save}
      </Button>
    </form>
  );
}
