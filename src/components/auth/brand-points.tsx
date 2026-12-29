"use client";

import { Check } from "lucide-react";
import type { Label } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

const POINTS: readonly Label[] = [
  "Class lists and parent links, managed by your school office.",
  "Teachers record observations; administrators review them before parents see them.",
  "Each family sees only their own children.",
];

/** The slogan and points beside the auth forms, in the language picked on sign-up. */
export function BrandPoints() {
  const t = useT();
  return (
    <div className="relative z-10 max-w-md">
      <p className="font-headline text-5xl leading-[1.02] font-extrabold tracking-[-0.03em] text-ink 2xl:text-6xl">
        {t("Teachers' admin, made simple.")}
      </p>
      <ul className="mt-8 flex flex-col gap-3 text-base text-ink/80">
        {POINTS.map((p) => (
          <li key={p} className="flex gap-3">
            <span aria-hidden className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-white">
              <Check className="size-3.5" />
            </span>
            {t(p)}
          </li>
        ))}
      </ul>
    </div>
  );
}
