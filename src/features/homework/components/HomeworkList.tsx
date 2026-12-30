import type { ReactNode } from "react";
import { formatSchoolDate } from "@/features/attendance/logic";
import type { Homework } from "@/features/homework/queries";
import { getT } from "@/lib/i18n/server";

/** One row per task, soonest first. `actionFor` adds a control to each row. */
export async function HomeworkList({ homework, today, actionFor }: { homework: Homework[]; today: string; actionFor?: (h: Homework) => ReactNode }) {
  const t = await getT();
  const due = (date: string) => {
    if (date === today) return t("Due today");
    const day = formatSchoolDate(date, t.language);
    return date < today ? t("Was due {date}", { date: day }) : t("Due {date}", { date: day });
  };
  return (
    <ul className="flex flex-col divide-y divide-line" data-testid="homework-list">
      {homework.map((h) => (
        <li key={h.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold [overflow-wrap:anywhere] text-ink">{h.title}</p>
            <p className="text-xs text-ink-muted">{due(h.dueDate)}</p>
            {h.details && <p className="mt-1 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{h.details}</p>}
          </div>
          {actionFor?.(h)}
        </li>
      ))}
    </ul>
  );
}
