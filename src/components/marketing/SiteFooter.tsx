import Link from "next/link";
import { Logo } from "@/components/auth/auth-shell";

export function SiteFooter({ contact }: { contact: string | null }) {
  return (
    <footer className="px-4 pb-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 rounded-hero bg-surface px-6 py-8 shadow-card md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="text-sm text-ink-muted">© {new Date().getFullYear()} EduFlow</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-ink-muted">
          <Link href="/security" className="hover:text-ink">Security &amp; POPIA</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          {contact && <a href={`mailto:${contact}`} className="hover:text-ink">{contact}</a>}
        </nav>
      </div>
    </footer>
  );
}
