import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementFeed } from "@/features/announcements/components/AnnouncementFeed";
import { listAnnouncements } from "@/features/announcements/queries";

export default async function TeacherAnnouncementsPage() {
  const announcements = await listAnnouncements();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Announcements" subtitle="News from the school office for you and your classes." />
      <AnnouncementFeed announcements={announcements} />
    </div>
  );
}
