"use client";

import { usePathname } from "next/navigation";
import { sastToday } from "@/features/attendance/logic";
import { isViewOnly } from "@/features/schools/suspension";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n/client";

/** Tells people their school is view-only; staff are also warned beforehand. */
export function ViewOnlyNotice({ readOnlyFrom, audience }: { readOnlyFrom: string | null; audience: "staff" | "parent" }) {
  const t = useT();
  usePathname(); // layouts stay put between pages: look at the date again on each one
  if (!readOnlyFrom) return null;
  const viewOnly = isViewOnly(readOnlyFrom, sastToday(new Date()));
  if (!viewOnly && audience === "parent") return null;
  return (
    <p role="status" data-testid="view-only-notice" className="mb-6 rounded-card bg-peach-from px-5 py-4 text-sm font-semibold text-peach-ink print:hidden">
      {audience === "parent"
        ? t("EduFlow is view-only for your school at the moment. You can read everything and update emergency contacts and medical details. For anything else, please contact the school.")
        : viewOnly
          ? "Your school is view-only. You can read and export everything, but nothing can be added or changed. Keep attendance and incidents on paper for now."
          : `Your school becomes view-only on ${formatDate(readOnlyFrom)}. From then on you can read and export everything, but nothing can be added or changed.`}
    </p>
  );
}
