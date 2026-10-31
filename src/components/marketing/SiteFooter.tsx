import Link from "next/link";

export function SiteFooter({ contact }: { contact: string | null }) {
  return (
    <footer className="border-t border-outline-variant/10 bg-surface-container-low">
      <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col md:flex-row gap-6 md:items-center md:justify-between text-sm text-on-surface-variant">
        <p>© {new Date().getFullYear()} EduFlow</p>
        <nav className="flex flex-wrap gap-6">
          <Link href="/security" className="hover:text-primary">Security &amp; POPIA</Link>
          <Link href="/privacy" className="hover:text-primary">Privacy</Link>
          <Link href="/terms" className="hover:text-primary">Terms</Link>
          {contact && <a href={`mailto:${contact}`} className="hover:text-primary">{contact}</a>}
        </nav>
      </div>
    </footer>
  );
}
