import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { formatSchoolDate, isWeekend } from "@/features/attendance/logic";
import type { Register } from "@/features/attendance/queries";
import { RegisterForm } from "./RegisterForm";

/** Register page body for teachers and admins: header, date picker and the register itself. */
export function RegisterView({
  register,
  date,
  today,
  canEdit,
  action,
  backHref,
  readOnlyNote,
}: {
  register: Register;
  date: string;
  today: string;
  canEdit: boolean;
  /** Path the date picker submits to. */
  action: string;
  backHref: string;
  /** Shown when the register can't be changed. */
  readOnlyNote?: string;
}) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={`Register: ${register.className}`} subtitle={date === today ? `Today, ${formatSchoolDate(date)}` : formatSchoolDate(date)} backHref={backHref} />

      <form action={action} method="get" className="flex flex-wrap items-end gap-2" aria-label="Choose a date">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-56">
          <label htmlFor="register-date" className="text-sm font-semibold text-ink">Date</label>
          <Input id="register-date" type="date" name="date" defaultValue={date} max={today} className="bg-surface shadow-card" />
        </div>
        <Button type="submit" variant="soft">
          <CalendarDays aria-hidden className="size-4" />
          Show
        </Button>
      </form>

      {isWeekend(date) && <p className="text-sm text-ink-muted">This day is a weekend.</p>}
      {!canEdit && readOnlyNote && (
        <p className="rounded-field bg-surface-muted px-4 py-3 text-sm text-ink" data-testid="register-read-only">{readOnlyNote}</p>
      )}

      {register.learners.length === 0 ? (
        <EmptyState illustration="folder" title="No learners in this class yet." />
      ) : (
        <RegisterForm
          key={`${register.classId}-${date}`}
          classId={register.classId}
          date={date}
          learners={register.learners}
          canEdit={canEdit}
          savedAt={register.savedAt}
          savedBy={register.savedBy}
        />
      )}
    </div>
  );
}
