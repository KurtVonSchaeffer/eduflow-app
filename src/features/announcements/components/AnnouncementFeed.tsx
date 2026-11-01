import { EmptyState } from "@/components/ui/empty-state";
import type { Announcement } from "@/features/announcements/queries";
import { AnnouncementCard } from "./AnnouncementCard";

/** Read-only list for teachers and parents (newest first). */
export function AnnouncementFeed({ announcements }: { announcements: Announcement[] }) {
  if (announcements.length === 0) {
    return <EmptyState illustration="bell" title="No announcements yet" body="When the school posts news for you, it will show here." />;
  }
  return (
    <div className="flex flex-col gap-3">
      {announcements.map((a) => (
        <AnnouncementCard key={a.id} announcement={a} headingAs="h2" />
      ))}
    </div>
  );
}
