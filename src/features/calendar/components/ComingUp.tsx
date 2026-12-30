import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { sastToday } from "@/features/attendance/logic";
import { listUpcomingEvents } from "@/features/calendar/queries";
import { EventList } from "./EventList";
import { getT } from "@/lib/i18n/server";

const SHOWN = 3;

/** Dashboard card with the next few events; nothing when the calendar is empty. */
export async function ComingUp({ href }: { href: string }) {
  const events = await listUpcomingEvents(sastToday(new Date()), SHOWN);
  if (events.length === 0) return null;
  const t = await getT();
  return (
    <Card
      title={t("Coming up")}
      actions={
        <Button asChild variant="ghost" size="sm">
          <Link href={href}>{t("See calendar")}</Link>
        </Button>
      }
    >
      <EventList events={events} />
    </Card>
  );
}
