import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementFeed } from "@/features/announcements/components/AnnouncementFeed";
import { listAnnouncements } from "@/features/announcements/queries";
import { markAnnouncementsRead } from "@/features/read-receipts/queries";

export default async function TeacherAnnouncementsPage() {
  const announcements = await listAnnouncements();
  await markAnnouncementsRead(announcements.map((a) => a.id)); // shown in full here, so seen (spec §4)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Announcements" subtitle="News from the school office for you and your classes." />
      <AnnouncementFeed announcements={announcements} />
    </div>
  );
}
