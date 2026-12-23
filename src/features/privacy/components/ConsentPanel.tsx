"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { recordConsent, withdrawConsent } from "@/features/privacy/actions";
import { PRIVACY_NOTICE_PATH, PRIVACY_NOTICE_VERSION } from "@/features/privacy/notice";
import type { ConsentState } from "@/features/privacy/queries";

export function ConsentPanel({
  studentId,
  firstName,
  consent,
}: {
  studentId: string;
  firstName: string;
  consent: ConsentState;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) {
    setPending(true);
    const result = await fn();
    setPending(false);
    setMessage(result.ok ? okText : (result.error ?? "Something went wrong."));
  }

  return (
    <Card title="Privacy and consent">
      <p className="text-sm text-ink-muted">
        {firstName} is a minor. EduFlow stores extra information (date of birth, contacts, health notes, updates and attendance)
        only after a parent or guardian accepts the{" "}
        <Link href={PRIVACY_NOTICE_PATH} className="font-semibold text-ink underline">
          privacy notice
        </Link>{" "}
        (version {PRIVACY_NOTICE_VERSION}).
      </p>
      <p className="mt-3 text-sm font-semibold text-ink" data-testid="consent-status">
        {consent.consented
          ? `Consent recorded${consent.consentedAt ? ` on ${consent.consentedAt.slice(0, 10)}` : ""}.`
          : "No consent on file. Extra learner information is blocked until you consent."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {!consent.consented && (
          <Button
            type="button"
            loading={pending}
            data-testid="give-consent"
            onClick={() => run(() => recordConsent(studentId), "Consent recorded.")}
          >
            I consent
          </Button>
        )}
        {consent.consented && (
          <Button
            type="button"
            variant="soft"
            loading={pending}
            data-testid="withdraw-consent"
            onClick={() => run(() => withdrawConsent(studentId), "Consent withdrawn.")}
          >
            Withdraw consent
          </Button>
        )}
        <Button asChild variant="soft">
          <a href={`/parent/children/${studentId}/export`} data-testid="export-learner">
            Download my child&apos;s data
          </a>
        </Button>
      </div>
      {message && (
        <p role="status" className="mt-3 text-sm font-medium text-ink">
          {message}
        </p>
      )}
    </Card>
  );
}
