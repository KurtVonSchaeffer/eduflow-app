"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "/#for-teachers", label: "For teachers" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/security", label: "Security & POPIA" },
];

export function SiteHeader({ dashboardHref }: { dashboardHref: string | null }) {
  const [open, setOpen] = useState(false);
  // Portal into the header so the menu links stay inside the banner landmark.
  const [header, setHeader] = useState<HTMLElement | null>(null);
  const account = dashboardHref ? { href: dashboardHref, label: "Go to dashboard" } : { href: "/auth/login", label: "Sign in" };

  return (
    <header ref={setHeader} className="sticky top-3 z-50 px-3 sm:top-4 sm:px-4">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 rounded-full bg-surface/85 pr-2 pl-4 shadow-float ring-1 ring-ink/5 backdrop-blur sm:pl-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-4 py-2 text-sm font-semibold text-ink-muted transition hover:bg-surface-muted hover:text-ink">
              {l.label}
            </Link>
          ))}
          <Link href={account.href} className="rounded-full px-4 py-2 text-sm font-semibold text-ink transition hover:bg-surface-muted">
            {account.label}
          </Link>
          <Button asChild size="md">
            <Link href="/demo">Request a demo</Link>
          </Button>
        </nav>

        <RadixDialog.Root open={open} onOpenChange={setOpen}>
          <RadixDialog.Trigger aria-label="Open menu" className="inline-flex size-11 items-center justify-center rounded-full bg-ink text-white md:hidden">
            <Menu aria-hidden className="size-5" />
          </RadixDialog.Trigger>
          <RadixDialog.Portal container={header}>
            <RadixDialog.Overlay className="anim-overlay fixed inset-0 z-50 bg-ink/30 backdrop-blur-sm md:hidden" />
            <RadixDialog.Content className="anim-drop fixed inset-x-3 top-3 z-50 rounded-hero bg-surface p-5 shadow-float md:hidden">
              <RadixDialog.Title className="sr-only">Menu</RadixDialog.Title>
              <RadixDialog.Description className="sr-only">Site navigation</RadixDialog.Description>
              <div className="flex items-center justify-between">
                <Logo />
                <RadixDialog.Close aria-label="Close menu" className="inline-flex size-11 items-center justify-center rounded-full bg-surface-muted">
                  <X aria-hidden className="size-5" />
                </RadixDialog.Close>
              </div>
              <nav aria-label="Main" className="mt-4 flex flex-col gap-1">
                {[...LINKS, account].map((l) => (
                  <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-field px-4 py-3 text-base font-semibold text-ink hover:bg-surface-muted">
                    {l.label}
                  </Link>
                ))}
                <Button asChild size="lg" className="mt-2">
                  <Link href="/demo" onClick={() => setOpen(false)}>Request a demo</Link>
                </Button>
              </nav>
            </RadixDialog.Content>
          </RadixDialog.Portal>
        </RadixDialog.Root>
      </div>
    </header>
  );
}
