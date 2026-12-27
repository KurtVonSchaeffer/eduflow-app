"use client";

import { useT } from "@/lib/i18n/client";

/** First focusable element on every page: jumps keyboard users past the header and nav to `#main`. */
export function SkipLink() {
  const t = useT();
  return (
    <a href="#main" className="sr-only z-[60] rounded-full bg-ink px-5 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
      {t("Skip to main content")}
    </a>
  );
}
