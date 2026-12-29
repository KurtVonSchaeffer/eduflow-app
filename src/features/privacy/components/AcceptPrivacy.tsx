"use client";

import { Checkbox } from "@/components/ui/field";
import { useT } from "@/lib/i18n/client";

/** The tick box on every form that links a parent to a child. */
export function AcceptPrivacy({ error }: { error?: string }) {
  const t = useT();
  const [before, after] = t("I am this child's parent or guardian, and I have read and accept the {link}.", { link: "|" }).split("|");
  return (
    <div>
      <Checkbox
        name="acceptPrivacy"
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "accept-privacy-error" : undefined}
        label={
          <>
            {before}
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">{t("privacy policy")}</a>{after}
          </>
        }
      />
      {error && <p id="accept-privacy-error" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
