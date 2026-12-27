import { CalendarView } from "@/features/calendar/components/CalendarView";
import { requireRole } from "@/lib/auth";

export default async function TeacherCalendarPage() {
  await requireRole("teacher");
  return <CalendarView backHref="/teacher/dashboard" />;
}
