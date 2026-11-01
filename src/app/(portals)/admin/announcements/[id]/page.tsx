import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementForm } from "@/features/announcements/components/AnnouncementForm";
import { getAnnouncement, listAudienceOptions } from "@/features/announcements/queries";
import { AttachmentManager } from "@/features/attachments/components/AttachmentManager";

export default async function EditAnnouncementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [announcement, options] = await Promise.all([getAnnouncement(id), listAudienceOptions()]);
  if (!announcement) notFound();
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Edit announcement" subtitle="Saving changes does not email parents again." backHref="/admin/announcements" />
      <AnnouncementForm options={options} announcement={announcement} schoolEmailsOn={false} />
      <Card title="Photos and files">
        <p className="mb-3 text-sm text-ink-muted">Everyone who can read this announcement can open its files. Files are saved straight away.</p>
        <AttachmentManager
          target={{ kind: "announcement", id: announcement.id }}
          initial={announcement.attachments}
          canUpload
          removableBy="all"
        />
      </Card>
    </div>
  );
}
