import { CalendarView } from "@/features/calendar/components/CalendarView";
import { requireRole } from "@/lib/auth";

export default async function ParentCalendarPage() {
  await requireRole("parent");
  return <CalendarView backHref="/parent/dashboard" />;
}
