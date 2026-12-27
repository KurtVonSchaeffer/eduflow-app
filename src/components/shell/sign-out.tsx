"use client";

import { LogOut } from "lucide-react";
import { signOut } from "@/features/auth/actions";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n/client";

const STOP_LIMIT_MS = 2000;

/** Stops this device's notifications, so the next person to use it doesn't see them. */
async function stopNotifications() {
  if (!("serviceWorker" in navigator && "PushManager" in window)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  await subscription?.unsubscribe();
}

/** Sign-out form; `withLabel` shows the text next to the icon (sidebar footer). */
export function SignOut({ withLabel = false, className }: { withLabel?: boolean; className?: string }) {
  const t = useT();
  return (
    <form
      action={async () => {
        // A failing or slow push service never keeps anyone signed in.
        await Promise.race([stopNotifications().catch(() => {}), new Promise((resolve) => setTimeout(resolve, STOP_LIMIT_MS))]);
        await signOut();
      }}
    >
      <button
        type="submit"
        aria-label={withLabel ? undefined : t("Sign out")}
        className={cn(
          "inline-flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold text-ink transition hover:bg-surface-muted",
          withLabel ? "w-full justify-start px-4 text-ink-muted hover:text-ink" : "size-11 bg-surface shadow-card",
          className,
        )}
      >
        <LogOut aria-hidden className="size-5" />
        {withLabel && t("Sign out")}
      </button>
    </form>
  );
}
