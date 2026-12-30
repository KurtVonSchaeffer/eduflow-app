"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { acceptPrivacyPolicy } from "@/features/privacy/actions";
import { useT } from "@/lib/i18n/client";

/** Asks parents who were linked before, or since the policy changed. Nothing is blocked until they do. */
export function AcceptPolicyCard() {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <Card title={t("Privacy policy")}>
      <p className="text-sm text-ink">
        {t("Please accept our privacy policy. It explains what the school keeps about your child in EduFlow, and who can see it.")}{" "}
        <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">{t("Read the privacy policy")}</a>
      </p>
      <Button
        className="mt-4"
        loading={pending}
        onClick={() =>
          start(async () => {
            const result = await acceptPrivacyPolicy();
            toast(result.ok ? { title: t("Thank you.") } : { title: t.message(result.error), tone: "danger" });
          })
        }
      >
        {t("I have read it and accept")}
      </Button>
    </Card>
  );
}
