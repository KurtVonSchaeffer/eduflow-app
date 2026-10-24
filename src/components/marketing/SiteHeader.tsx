"use client";

import Link from "next/link";
import { useState } from "react";

const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/security", label: "Security & POPIA" },
];

export function SiteHeader({ dashboardHref }: { dashboardHref: string | null }) {
  const [open, setOpen] = useState(false);
  const account = dashboardHref
    ? { href: dashboardHref, label: "Go to dashboard" }
    : { href: "/auth/login", label: "Sign in" };

  return (
    <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-xl border-b border-outline-variant/10">
      <div className="max-w-6xl mx-auto flex items-center justify-between px-6 h-16">
        <Link href="/" className="flex items-center gap-2 font-headline font-black tracking-tighter text-on-surface text-lg">
          <span className="material-symbols-outlined text-primary">school</span>EduFlow
        </Link>
        <nav className="hidden md:flex items-center gap-8">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="font-headline font-semibold text-on-surface-variant hover:text-primary">
              {l.label}
            </Link>
          ))}
          <Link href={account.href} className="font-headline font-semibold text-on-surface hover:text-primary">{account.label}</Link>
          <Link href="/demo" className="bg-gradient-to-br from-black to-[#131b2e] text-white font-headline font-bold py-2.5 px-5 rounded-xl">
            Request a demo
          </Link>
        </nav>
        <button
          type="button"
          className="md:hidden text-sm font-bold uppercase tracking-wider text-on-surface"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          Menu
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" className="md:hidden border-t border-outline-variant/10 px-6 py-4 flex flex-col gap-4 bg-white">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="font-headline font-semibold text-on-surface">
              {l.label}
            </Link>
          ))}
          <Link href={account.href} onClick={() => setOpen(false)} className="font-headline font-semibold text-on-surface">{account.label}</Link>
          <Link href="/demo" onClick={() => setOpen(false)} className="font-headline font-bold text-primary">Request a demo</Link>
        </nav>
      )}
    </header>
  );
}
