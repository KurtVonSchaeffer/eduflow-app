import { ArrowUpRight, BellDot, CalendarDays } from "lucide-react";
import Link from "next/link";
import { initials } from "@/components/ui/avatar";
import { Chip } from "@/components/ui/chip";
import { Illustration, type IllustrationName } from "@/components/ui/illustration";
import { heroBg } from "@/components/ui/tone-classes";
import type { ChildSummary } from "@/features/guardians/queries";
import { newUpdatesLabel } from "@/features/read-receipts/logic";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { getT } from "@/lib/i18n/server";

const LOOKS: { tone: Tone; illustration: IllustrationName }[] = [
  { tone: "peach", illustration: "book" },
  { tone: "sky", illustration: "pencil" },
  { tone: "mint", illustration: "star" },
  { tone: "lavender", illustration: "calendar" },
];

/** A child's hero card on the parent dashboard; `index` picks the colour so siblings look distinct. */
export async function ChildCard({ child, index = 0 }: { child: ChildSummary; index?: number }) {
  const t = await getT();
  const look = LOOKS[index % LOOKS.length];
  const fresh = newUpdatesLabel(child.newUpdates, t);
  return (
    <Link
      href={`/parent/children/${child.id}`}
      className={cn("group relative isolate flex flex-col overflow-hidden rounded-hero p-6 transition duration-150 hover:-translate-y-0.5 hover:shadow-card active:scale-[0.99] sm:p-7", heroBg[look.tone])}
    >
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-12 -z-10 size-56 rounded-full bg-white/35 blur-3xl" />
      <div className="flex items-start justify-between gap-3 pr-24 sm:pr-32">
        <span aria-hidden className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-surface/80 font-headline text-base font-bold text-ink">
          {initials(`${child.firstName} ${child.lastName}`)}
        </span>
      </div>
      <p title={`${child.firstName} ${child.lastName}`} className="mt-4 line-clamp-3 pr-24 font-headline text-[1.75rem] leading-[1.08] font-extrabold tracking-[-0.02em] break-words text-ink sm:pr-32 sm:text-3xl">
        {child.firstName} {child.lastName}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip tone="neutral" className="bg-surface/70 text-ink">{child.className ?? t("Class not assigned yet")}</Chip>
        {child.homeroomTeacher && <Chip tone="neutral" className="bg-surface/70 text-ink">{child.homeroomTeacher}</Chip>}
        {fresh && (
          <Chip icon={BellDot} className="bg-ink text-white" title={fresh}>
            <span data-testid="child-new-updates">{fresh}</span>
          </Chip>
        )}
      </div>
      <div className="relative z-10 mt-5 flex items-center gap-3 rounded-[20px] bg-surface/90 p-3 pr-2 shadow-card backdrop-blur">
        <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-ink">
          <CalendarDays className="size-4" />
        </span>
        <span className="min-w-0 flex-1 text-sm">
          {child.latestUpdate ? (
            <>
              <span className="block truncate font-semibold text-ink">{t("Latest update: {title}", { title: child.latestUpdate.title })}</span>
              <span className="text-xs text-ink-muted">{formatDate(child.latestUpdate.occurredAt, t.language)}</span>
            </>
          ) : (
            <span className="font-semibold text-ink">{t("No updates yet")}</span>
          )}
        </span>
        <span className="sr-only">{t("View updates")}</span>
        <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform duration-150 group-hover:rotate-45">
          <ArrowUpRight className="size-4" />
        </span>
      </div>
      <Illustration name={look.illustration} size={200} eager={index === 0} className="absolute top-4 -right-3 size-28 rotate-6 drop-shadow-[0_18px_24px_rgb(14_17_22/0.18)] max-[359px]:hidden sm:size-36" />
    </Link>
  );
}
