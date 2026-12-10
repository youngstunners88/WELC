"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import { requestPasswordReset } from "@/app/(auth)/forgot-password/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Dictionary } from "@/lib/i18n";

export function ForgotPasswordForm({ dict }: { dict: Dictionary }) {
  const t = dict.reset;
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();

  function onSubmit(formData: FormData) {
    const email = String(formData.get("email") ?? "");
    startTransition(async () => {
      const result = await requestPasswordReset(email);
      if ("error" in result) {
        toast.error(t.errors[result.error]);
        return;
      }
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div role="status" className="space-y-3 rounded-lg border bg-muted/40 p-4">
        <div className="flex items-center gap-2 font-medium">
          <MailCheck className="h-4 w-4" aria-hidden />
          {t.sentTitle}
        </div>
        <p className="text-sm text-muted-foreground">{t.sent}</p>
      </div>
    );
  }

  return (
    <form action={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">{dict.auth.email}</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? dict.common.loading : t.send}
      </Button>
    </form>
  );
}
