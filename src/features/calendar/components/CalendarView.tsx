import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { listUpcomingEvents } from "@/features/calendar/queries";
import { EventList } from "./EventList";
import { getT } from "@/lib/i18n/server";

/** The teacher and parent calendar page. */
export async function CalendarView({ backHref }: { backHref: string }) {
  const t = await getT();
  const events = await listUpcomingEvents(sastToday(new Date()));
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={t("Calendar")} subtitle={t("Term dates and school events.")} backHref={backHref} />
      {events.length === 0 ? <EmptyState illustration="calendar" title={t("Nothing coming up")} body={t("The school's dates appear here.")} /> : <Card><EventList events={events} /></Card>}
    </div>
  );
}
