import { Eye, Mail, Pencil } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementCard } from "@/features/announcements/components/AnnouncementCard";
import { AnnouncementForm } from "@/features/announcements/components/AnnouncementForm";
import { DeleteAnnouncementButton } from "@/features/announcements/components/DeleteAnnouncementButton";
import { RetryEmailsButton } from "@/features/announcements/components/RetryEmailsButton";
import { emailSummaryLabel } from "@/features/announcements/email-summary";
import { getAnnouncementEmailSummaries, listAnnouncements, listAudienceOptions } from "@/features/announcements/queries";
import { seenByLabel } from "@/features/read-receipts/logic";
import { getAnnouncementSeenCounts } from "@/features/read-receipts/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

// Parent emails are sent after the response by this page's actions.
export const maxDuration = 300;

export default async function AdminAnnouncementsPage() {
  const profile = await requireRole("admin");
  const [announcements, options, school] = await Promise.all([
    listAnnouncements({ pinnedFirst: true }),
    listAudienceOptions(),
    profile.school_id ? getSchool(profile.school_id) : null,
  ]);
  const ids = announcements.map((a) => a.id);
  const [seen, emails] = await Promise.all([getAnnouncementSeenCounts(ids), getAnnouncementEmailSummaries(ids)]);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Announcements" subtitle="News for the whole school, one grade or one class. Teachers and parents see what is meant for them." />
      <AnnouncementForm options={options} schoolEmailsOn={school?.parent_email_alerts ?? true} />
      <section className="flex flex-col gap-3" aria-labelledby="posted-announcements">
        <h2 id="posted-announcements" className="font-headline text-xl font-extrabold text-ink">Posted</h2>
        {announcements.length === 0 ? (
          <EmptyState illustration="bell" title="No announcements yet" body="Post your first announcement above." />
        ) : (
          announcements.map((a) => {
            const email = emails.get(a.id);
            const incomplete = email && !email.sending && email.sent < email.total;
            return (
              <AnnouncementCard
                key={a.id}
                announcement={a}
                meta={
                  <>
                    <Chip icon={Eye} className={a.pinned ? "bg-surface/70 text-ink" : undefined}>
                      <span data-testid="announcement-seen">{seenByLabel(seen.get(a.id) ?? 0)}</span>
                    </Chip>
                    {email && (
                      <Chip icon={Mail} tone={incomplete ? "danger" : "neutral"} className={a.pinned && !incomplete ? "bg-surface/70 text-ink" : undefined}>
                        <span data-testid="announcement-emails">{emailSummaryLabel(email)}</span>
                      </Chip>
                    )}
                  </>
                }
                actions={
                  <>
                    {incomplete && <RetryEmailsButton id={a.id} title={a.title} unsent={email.total - email.sent} />}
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
            );
          })
        )}
      </section>
    </div>
  );
}
