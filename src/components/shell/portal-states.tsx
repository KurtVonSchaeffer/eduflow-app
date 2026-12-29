"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Illustration } from "@/components/ui/illustration";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/lib/i18n/client";

function StateCard({ illustration, title, body, children }: { illustration: "bell" | "folder"; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-6 flex max-w-xl flex-col items-center gap-3 rounded-hero bg-surface px-6 py-12 text-center shadow-card">
      <Illustration name={illustration} size={128} className="size-28" />
      <h1 className="font-headline text-2xl font-bold text-ink">{title}</h1>
      <p className="max-w-sm text-sm text-ink-muted">{body}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}

export function PortalError({ home, retry }: { home: string; retry: () => void }) {
  const t = useT();
  return (
    <StateCard illustration="bell" title={t("Something went wrong.")} body={t("Please try again. If it keeps happening, contact your school office.")}>
      <Button onClick={retry}>{t("Try again")}</Button>
      <Button asChild variant="soft">
        <Link href={home}>{t("Back to dashboard")}</Link>
      </Button>
    </StateCard>
  );
}

export function PortalNotFound({ home }: { home: string }) {
  const t = useT();
  return (
    <StateCard illustration="folder" title={t("This page could not be found.")} body={t("It may have been removed, or you may not have access to it.")}>
      <Button asChild>
        <Link href={home}>{t("Back to dashboard")}</Link>
      </Button>
    </StateCard>
  );
}

/** Outside the portals: public and sign-in pages, and a portal whose frame itself could not load. */
export function SiteError({ retry }: { retry: () => void }) {
  return (
    <main className="px-4 py-10">
      <StateCard illustration="bell" title="Something went wrong." body="Please try again. If it keeps happening, wait a few minutes and come back.">
        <Button onClick={retry}>Try again</Button>
        <Button asChild variant="soft">
          <Link href="/">Go to the home page</Link>
        </Button>
      </StateCard>
    </main>
  );
}

export function SiteNotFound() {
  return (
    <main className="px-4 py-10">
      <StateCard illustration="folder" title="This page could not be found." body="The link may be old or mistyped.">
        <Button asChild>
          <Link href="/">Go to the home page</Link>
        </Button>
        <Button asChild variant="soft">
          <Link href="/auth/login">Sign in</Link>
        </Button>
      </StateCard>
    </main>
  );
}

export function PortalLoading() {
  const t = useT();
  return (
    <div aria-busy="true" aria-label={t("Loading")} className="flex flex-col gap-4">
      <Skeleton className="h-9 w-1/2 max-w-xs rounded-full" />
      <Skeleton className="h-36 rounded-hero" />
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
    </div>
  );
}
