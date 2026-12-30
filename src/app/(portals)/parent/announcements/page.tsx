import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementFeed } from "@/features/announcements/components/AnnouncementFeed";
import { listAnnouncements } from "@/features/announcements/queries";
import { markAnnouncementsRead } from "@/features/read-receipts/queries";
import { getT } from "@/lib/i18n/server";

export default async function ParentAnnouncementsPage() {
  const t = await getT();
  const announcements = await listAnnouncements();
  await markAnnouncementsRead(announcements.map((a) => a.id)); // shown in full here, so seen (spec §4)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("Announcements")} subtitle={t("News from your children's school.")} />
      <AnnouncementFeed announcements={announcements} />
    </div>
  );
}
