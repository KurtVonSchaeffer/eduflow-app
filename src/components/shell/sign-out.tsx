import { LogOut } from "lucide-react";
import { signOut } from "@/features/auth/actions";
import { cn } from "@/lib/cn";

/** Sign-out form; `withLabel` shows the text next to the icon (sidebar footer). */
export function SignOut({ withLabel = false, className }: { withLabel?: boolean; className?: string }) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        aria-label={withLabel ? undefined : "Sign out"}
        className={cn(
          "inline-flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold text-ink transition hover:bg-surface-muted",
          withLabel ? "w-full justify-start px-4 text-ink-muted hover:text-ink" : "size-11 bg-surface shadow-card",
          className,
        )}
      >
        <LogOut aria-hidden className="size-5" />
        {withLabel && "Sign out"}
      </button>
    </form>
  );
}
