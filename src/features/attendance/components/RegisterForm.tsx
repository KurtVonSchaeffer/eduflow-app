"use client";

import { Check, Clock, MessageSquarePlus, MessageSquareText, ShieldCheck, X } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/field";
import { saveRegister, type SaveRegisterState } from "@/features/attendance/actions";
import { countStatuses, NOTE_MAX, nextStatus, sastTime, STATUS_LABEL, type AttendanceStatus } from "@/features/attendance/logic";
import type { RegisterLearner } from "@/features/attendance/queries";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n/client";

const STATUS_STYLE: Record<AttendanceStatus, string> = {
  present: "bg-success-soft text-success",
  absent: "bg-danger-soft text-danger",
  late: "bg-peach-from text-peach-ink",
  excused: "bg-sky-from text-sky-ink",
};

const STATUS_ICON = { present: Check, absent: X, late: Clock, excused: ShieldCheck } as const;

/** Status label with its colour and icon. */
export function StatusPill({ status }: { status: AttendanceStatus }) {
  const t = useT();
  const Icon = STATUS_ICON[status];
  return (
    <span className={cn("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold", STATUS_STYLE[status])}>
      <Icon aria-hidden className="size-4" />
      {t(STATUS_LABEL[status])}
    </span>
  );
}

type RowState = { status: AttendanceStatus; note: string; noteOpen: boolean };

/**
 * A class register. Everyone starts as Present (Excused if a parent reported them away, or their saved status); one tap moves a learner
 * to the next status (Present, Absent, Late, Excused). Notes are optional and tucked away.
 * With `canEdit` false the register is read-only.
 */
export function RegisterForm({
  classId,
  date,
  learners,
  canEdit,
  savedAt,
  savedBy,
}: {
  classId: string;
  date: string;
  learners: RegisterLearner[];
  canEdit: boolean;
  savedAt: string | null;
  savedBy: string | null;
}) {
  const [rows, setRows] = useState<Record<string, RowState>>(() =>
    Object.fromEntries(learners.map((l) => [l.id, { status: l.status ?? (l.reportedAway === null ? "present" : "excused"), note: l.note, noteOpen: false }])),
  );
  const [state, formAction, pending] = useActionState<SaveRegisterState | null, FormData>(saveRegister, null);

  const counts = useMemo(() => countStatuses(Object.values(rows)), [rows]);
  const payload = JSON.stringify(learners.map((l) => ({ studentId: l.id, status: rows[l.id].status, note: rows[l.id].note })));
  const lastSaved = state?.ok ? state.data.savedAt : savedAt;

  const update = (id: string, patch: Partial<RowState>) => setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="rows" value={payload} />

      <div className="flex flex-wrap items-center gap-2" aria-label="Register summary">
        {(["present", "absent", "late", "excused"] as const).map((s) => (
          <Chip key={s} className={STATUS_STYLE[s]} icon={STATUS_ICON[s]}>
            <span data-testid={`count-${s}`}>{`${STATUS_LABEL[s]}: ${counts[s]}`}</span>
          </Chip>
        ))}
      </div>

      <p className="text-sm text-ink-muted" data-testid="register-saved">
        {lastSaved
          ? `Saved at ${sastTime(lastSaved)}${!state?.ok && savedBy ? ` by ${savedBy}` : ""}.`
          : canEdit
            ? "Not taken yet. Everyone starts as Present, or Excused if a parent reported them away. Tap a learner to change their status."
            : "No register was taken on this day."}
      </p>

      {canEdit && !lastSaved && learners.length > 0 && (
        <p className="sr-only">Each tap moves to the next status: Present, Absent, Late, Excused.</p>
      )}

      <ul className="flex flex-col gap-2">
        {learners.map((l) => {
          const row = rows[l.id];
          const name = `${l.lastName}, ${l.firstName}`;
          const noteId = `note-${l.id}`;
          return (
            <li key={l.id} className="rounded-card bg-surface p-2 shadow-card">
              <div className="flex items-stretch gap-2">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => update(l.id, { status: nextStatus(row.status) })}
                    aria-label={`${name}: ${STATUS_LABEL[row.status]}. Tap to change.`}
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-field px-3 text-left transition duration-150 hover:bg-surface-muted active:scale-[0.99]"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium text-ink" title={name}>{name}</span>
                    <StatusPill status={row.status} />
                  </button>
                ) : (
                  <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3">
                    <span className="min-w-0 flex-1 truncate font-medium text-ink" title={name}>{name}</span>
                    {l.status ? (
                      <StatusPill status={l.status} />
                    ) : (
                      <span className="shrink-0 text-sm text-ink-muted">Not recorded</span>
                    )}
                  </div>
                )}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => update(l.id, { noteOpen: !row.noteOpen })}
                    aria-expanded={row.noteOpen}
                    aria-controls={noteId}
                    aria-label={`${row.note ? "Edit" : "Add"} note for ${l.firstName} ${l.lastName}`}
                    className={cn(
                      "inline-flex min-h-14 w-12 shrink-0 items-center justify-center rounded-field transition hover:bg-surface-muted",
                      row.note ? "text-ink" : "text-ink-muted",
                    )}
                  >
                    {row.note ? <MessageSquareText aria-hidden className="size-5" /> : <MessageSquarePlus aria-hidden className="size-5" />}
                  </button>
                )}
              </div>
              {l.reportedAway !== null && (
                <p className="px-3 pb-2 text-sm [overflow-wrap:anywhere] text-ink-muted" data-testid="reported-away">
                  {l.reportedAway ? `A parent reported them away: ${l.reportedAway}` : "A parent reported them away."}
                </p>
              )}
              {canEdit && row.noteOpen && (
                <div id={noteId} className="px-2 pt-1 pb-2">
                  <label htmlFor={`${noteId}-input`} className="mb-1.5 block text-sm font-semibold text-ink">
                    Note for {l.firstName} (optional)
                  </label>
                  <Input
                    id={`${noteId}-input`}
                    value={row.note}
                    maxLength={NOTE_MAX}
                    onChange={(e) => update(l.id, { note: e.target.value })}
                    placeholder="For example: parent phoned, doctor's appointment"
                  />
                </div>
              )}
              {!canEdit && l.note && <p className="px-3 pb-2 text-sm text-ink-muted">{l.note}</p>}
            </li>
          );
        })}
      </ul>

      {state && !state.ok && (
        <p role="alert" className="rounded-field bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{state.error}</p>
      )}
      {state?.ok && (
        <p role="status" className="rounded-field bg-success-soft px-4 py-3 text-sm font-medium text-success">
          {`Register saved at ${sastTime(state.data.savedAt)}.`}
        </p>
      )}

      {canEdit && learners.length > 0 && (
        <Button type="submit" size="lg" loading={pending} className="w-full sm:w-auto sm:self-start">
          Save register
        </Button>
      )}
    </form>
  );
}
