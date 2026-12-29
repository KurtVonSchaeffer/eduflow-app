"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { acceptPrivacyPolicy } from "@/features/privacy/actions";

/** Asks parents who were linked before, or since the policy changed. Nothing is blocked until they do. */
export function AcceptPolicyCard() {
  const [pending, start] = useTransition();
  return (
    <Card title="Privacy policy">
      <p className="text-sm text-ink">
        Please accept our privacy policy. It explains what the school keeps about your child in EduFlow, and who can see it.{" "}
        <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">Read the privacy policy</a>
      </p>
      <Button
        className="mt-4"
        loading={pending}
        onClick={() =>
          start(async () => {
            const result = await acceptPrivacyPolicy();
            toast(result.ok ? { title: "Thank you." } : { title: result.error, tone: "danger" });
          })
        }
      >
        I have read it and accept
      </Button>
    </Card>
  );
}
