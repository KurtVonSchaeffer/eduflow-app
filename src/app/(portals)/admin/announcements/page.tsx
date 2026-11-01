import { Pencil } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementCard } from "@/features/announcements/components/AnnouncementCard";
import { AnnouncementForm } from "@/features/announcements/components/AnnouncementForm";
import { DeleteAnnouncementButton } from "@/features/announcements/components/DeleteAnnouncementButton";
import { listAnnouncements, listAudienceOptions } from "@/features/announcements/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminAnnouncementsPage() {
  const profile = await requireRole("admin");
  const [announcements, options, school] = await Promise.all([
    listAnnouncements({ pinnedFirst: true }),
    listAudienceOptions(),
    profile.school_id ? getSchool(profile.school_id) : null,
  ]);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Announcements" subtitle="News for the whole school, one grade or one class. Teachers and parents see what is meant for them." />
      <AnnouncementForm options={options} schoolEmailsOn={school?.parent_email_alerts ?? true} />
      <section className="flex flex-col gap-3" aria-labelledby="posted-announcements">
        <h2 id="posted-announcements" className="font-headline text-xl font-extrabold text-ink">Posted</h2>
        {announcements.length === 0 ? (
          <EmptyState illustration="bell" title="No announcements yet" body="Post your first announcement above." />
        ) : (
          announcements.map((a) => (
            <AnnouncementCard
              key={a.id}
              announcement={a}
              actions={
                <>
                  <Button asChild variant="soft">
                    <Link href={`/admin/announcements/${a.id}`} aria-label={`Edit "${a.title}"`}>
                      <Pencil aria-hidden className="size-4" />
                      Edit
                    </Link>
                  </Button>
                  <DeleteAnnouncementButton id={a.id} title={a.title} />
                </>
              }
            />
          ))
        )}
      </section>
    </div>
  );
}
