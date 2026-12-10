"use client";

import { Mail } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { retryAnnouncementEmails } from "@/features/announcements/actions";

/** Emails the parents an earlier send did not reach. */
export function RetryEmailsButton({ id, title, unsent }: { id: string; title: string; unsent: number }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="soft"
      loading={pending}
      aria-label={`Email the other ${unsent} about "${title}"`}
      onClick={() =>
        startTransition(async () => {
          const result = await retryAnnouncementEmails(id);
          toast(result.ok ? { title: "Parents are being emailed." } : { title: result.error, tone: "danger" });
        })
      }
    >
      <Mail aria-hidden className="size-4" />
      Email the other {unsent}
    </Button>
  );
}
