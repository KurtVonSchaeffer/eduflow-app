import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementFeed } from "@/features/announcements/components/AnnouncementFeed";
import { listAnnouncements } from "@/features/announcements/queries";

export default async function ParentAnnouncementsPage() {
  const announcements = await listAnnouncements();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Announcements" subtitle="News from your children's school." />
      <AnnouncementFeed announcements={announcements} />
    </div>
  );
}
