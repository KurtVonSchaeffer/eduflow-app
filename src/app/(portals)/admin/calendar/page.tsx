import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listAudienceOptions } from "@/features/announcements/queries";
import { sastToday } from "@/features/attendance/logic";
import { EventForm } from "@/features/calendar/components/EventForm";
import { EventList } from "@/features/calendar/components/EventList";
import { listUpcomingEvents } from "@/features/calendar/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminCalendarPage() {
  await requireRole("admin");
  const [events, options] = await Promise.all([listUpcomingEvents(sastToday(new Date())), listAudienceOptions()]);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Calendar" subtitle="Term dates, sports days, parent evenings. Teachers and parents see what is meant for them." />
      <EventForm options={options} />
      {events.length === 0 ? (
        <EmptyState illustration="calendar" title="Nothing coming up" body="Add your first date above." />
      ) : (
        <Card title="Coming up"><EventList events={events} canRemove /></Card>
      )}
    </div>
  );
}
