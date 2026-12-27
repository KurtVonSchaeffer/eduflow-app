import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { listUpcomingEvents } from "@/features/calendar/queries";
import { EventList } from "./EventList";

/** The teacher and parent calendar page. */
export async function CalendarView({ backHref }: { backHref: string }) {
  const events = await listUpcomingEvents(sastToday(new Date()));
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Calendar" subtitle="Term dates and school events." backHref={backHref} />
      {events.length === 0 ? <EmptyState illustration="calendar" title="Nothing coming up" body="The school's dates appear here." /> : <Card><EventList events={events} /></Card>}
    </div>
  );
}
