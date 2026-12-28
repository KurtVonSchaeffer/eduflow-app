import { countEntries, type RecordEntry } from "@/features/discipline/record";
import { formatSchoolDate } from "@/features/attendance/logic";

/** A learner's record in date order, laid out to be printed. */
export function LearnerRecord({ entries }: { entries: RecordEntry[] }) {
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3" data-testid="record-counts">
        {countEntries(entries).map((c) => (
          <div key={c.label} className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
            <dt className="text-sm text-ink-muted">{c.label}</dt>
            <dd className="font-semibold text-ink tabular-nums">{c.count}</dd>
          </div>
        ))}
      </dl>
      {entries.length === 0 ? (
        <p className="text-ink-muted">Nothing on file in this time.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-line" data-testid="record-entries">
          {entries.map((e) => (
            <li key={`${e.kind}-${e.id}`} className="grid gap-x-6 gap-y-1 py-4 print:py-2 sm:grid-cols-[11rem_1fr] print:grid-cols-[11rem_1fr]">
              <div className="text-sm">
                <p className="font-semibold text-ink">{formatSchoolDate(e.date)}</p>
                <p className="text-ink-muted">{e.time ? `${e.kind}, ${e.time}` : e.kind}</p>
              </div>
              <div className="flex min-w-0 flex-col gap-1 text-sm [overflow-wrap:anywhere]">
                <p className="break-after-avoid font-semibold text-ink">{e.title}</p>
                {e.body && <p className="whitespace-pre-wrap text-ink">{e.body}</p>}
                {e.facts.map((f, i) => <p key={i} className="whitespace-pre-wrap text-ink-muted">{f}</p>)}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
