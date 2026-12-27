import { EmptyState } from "@/components/ui/empty-state";
import type { Announcement } from "@/features/announcements/queries";
import { AnnouncementCard } from "./AnnouncementCard";
import { getT } from "@/lib/i18n/server";

/** Read-only list for teachers and parents (newest first). */
export async function AnnouncementFeed({ announcements }: { announcements: Announcement[] }) {
  const t = await getT();
  if (announcements.length === 0) {
    return <EmptyState illustration="bell" title={t("No announcements yet")} body={t("When the school posts news for you, it will show here.")} />;
  }
  return (
    <div className="flex flex-col gap-3">
      {announcements.map((a) => (
        <AnnouncementCard key={a.id} announcement={a} headingAs="h2" />
      ))}
    </div>
  );
}
