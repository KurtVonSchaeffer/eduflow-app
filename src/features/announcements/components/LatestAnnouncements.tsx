import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Announcement } from "@/features/announcements/queries";
import { AnnouncementCard } from "./AnnouncementCard";
import { getT } from "@/lib/i18n/server";

/** Dashboard section: the latest few announcements (pinned first). Renders nothing when there are none. */
export async function LatestAnnouncements({ announcements, href }: { announcements: Announcement[]; href: string }) {
  if (announcements.length === 0) return null;
  const t = await getT();
  return (
    <section className="flex flex-col gap-3" aria-labelledby="latest-announcements">
      <div className="flex items-center justify-between gap-3">
        <h2 id="latest-announcements" className="font-headline text-xl font-extrabold text-ink">
          {t("Announcements")}
        </h2>
        <Button asChild variant="ghost" size="sm" className="min-h-11">
          <Link href={href}>{t("See all")}</Link>
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        {announcements.map((a) => (
          <AnnouncementCard key={a.id} announcement={a} clamp />
        ))}
      </div>
    </section>
  );
}
