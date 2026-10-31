"use client";

import { formatDate } from "@/lib/format";
import { useState, useTransition } from "react";
import { generateLinkCode, revokeLinkCode } from "@/features/link-codes/actions";
import { cardClass, linkButtonClass, primaryButtonClass } from "@/components/ui/form-styles";

export function LinkCodePanel({
  studentId,
  active,
  disabled,
}: {
  studentId: string;
  active: { last4: string; createdAt: string } | null;
  disabled: boolean;
}) {
  const [pending, start] = useTransition();
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function generate() {
    start(async () => {
      const r = await generateLinkCode(studentId);
      if (r.ok) {
        setCode(r.data.code);
        setCopied(false);
        setError(null);
      } else setError(r.error);
    });
  }

  function revoke() {
    start(async () => {
      const r = await revokeLinkCode(studentId);
      setCode(null);
      setError(r.ok ? null : r.error);
    });
  }

  return (
    <section className={`${cardClass} space-y-3`}>
      <h2 className="font-headline font-bold text-lg text-on-surface">Parent link code</h2>
      {disabled ? (
        <p className="text-sm text-on-surface-variant">Withdrawn students can&apos;t be linked to new parents.</p>
      ) : code ? (
        <div className="space-y-2">
          <p className="font-mono text-2xl tracking-widest text-on-surface" data-testid="link-code">{code}</p>
          <p className="text-xs text-on-surface-variant">
            Give this to the parent now — it won&apos;t be shown again. Parents can share one code until you regenerate it.
          </p>
          <button
            type="button"
            className={linkButtonClass}
            onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true))}
          >
            {copied ? "Copied" : "Copy code"}
          </button>
        </div>
      ) : active ? (
        <p className="text-sm text-on-surface">
          Active code <span className="font-mono">•••• {active.last4}</span>
          <span className="text-on-surface-variant"> · created {formatDate(active.createdAt)}</span>
        </p>
      ) : (
        <p className="text-sm text-on-surface-variant">No active code.</p>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-[#93000a]">{error}</p>}
      {!disabled && (
        <div className="flex items-center gap-4">
          <button type="button" disabled={pending} onClick={generate} className={primaryButtonClass}>
            {active || code ? "Regenerate code" : "Generate link code"}
          </button>
          {(active || code) && (
            <button type="button" disabled={pending} onClick={revoke} className={linkButtonClass}>
              Revoke
            </button>
          )}
        </div>
      )}
    </section>
  );
}
