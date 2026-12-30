import { Chip } from "@/components/ui/chip";
import { audienceLabel } from "@/features/announcements/audience";
import { formatSchoolDate } from "@/features/attendance/logic";
import type { SchoolEvent } from "@/features/calendar/queries";
import { RemoveEventButton } from "./RemoveEventButton";
import type { Translator } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";

function when(e: SchoolEvent, t: Translator): string {
  const from = formatSchoolDate(e.startsOn, t.language);
  const days = e.startsOn === e.endsOn ? from : t("{from} to {to}", { from, to: formatSchoolDate(e.endsOn, t.language) });
  return e.startTime ? `${days}, ${e.startTime}` : days;
}

export async function EventList({ events, canRemove = false }: { events: SchoolEvent[]; canRemove?: boolean }) {
  const t = await getT();
  return (
    <ul className="flex flex-col divide-y divide-line" data-testid="event-list">
      {events.map((e) => (
        <li key={e.id} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-sm text-ink-muted">{when(e, t)}</p>
            <p className="font-semibold [overflow-wrap:anywhere] text-ink">{e.title}</p>
            {e.details && <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{e.details}</p>}
            {(canRemove || e.audience !== "school") && <Chip className="mt-1 self-start">{audienceLabel(e, t)}</Chip>}
          </div>
          {canRemove && <RemoveEventButton id={e.id} title={e.title} />}
        </li>
      ))}
    </ul>
  );
}
