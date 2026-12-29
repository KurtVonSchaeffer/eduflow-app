import { Bell, Check, ChevronRight, ClipboardCheck, Clock, Heart, Lock, Search, Send, Sparkles, Star, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/*
 * Product mockups built from real UI markup (fictional data) instead of screenshots:
 * crisp at any size and always in step with the current design. Decorative: each
 * frame is one labelled image for assistive tech.
 */

export function PhoneFrame({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className={cn("relative w-[280px] rounded-[44px] bg-ink p-2.5 shadow-[0_40px_80px_-20px_rgb(14_17_22/0.45)] sm:w-[300px]", className)}>
      <div aria-hidden className="absolute top-4 left-1/2 z-10 h-6 w-24 -translate-x-1/2 rounded-full bg-ink" />
      <div aria-hidden className="relative h-[580px] overflow-hidden rounded-[36px] bg-canvas sm:h-[610px]">{children}</div>
    </div>
  );
}

function StatusBar() {
  return (
    <div className="flex items-center justify-between px-6 pt-3.5 pb-2 text-[11px] font-semibold text-ink">
      <span>9:41</span>
      <span className="flex gap-1">
        <span className="h-2.5 w-4 rounded-sm bg-ink" />
        <span className="h-2.5 w-2.5 rounded-full bg-ink" />
      </span>
    </div>
  );
}

const UPDATES = [
  { title: "Teamwork in science", when: "Today, 10:20", chip: "Positive", tone: "bg-mint-from text-mint-ink", icon: Star },
  { title: "Reading at home", when: "Tue, 14:05", chip: "Learning", tone: "bg-sky-from text-sky-ink", icon: Sparkles },
  { title: "Bumped knee", when: "Mon, 11:40", chip: "Health", tone: "bg-rose-from text-rose-ink", icon: Heart },
];

/** The parent's phone: greeting, child card, approved updates. */
export function ParentScreen() {
  return (
    <div className="flex h-full flex-col">
      <StatusBar />
      <div className="flex items-center justify-between px-5 pt-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-10 items-center justify-center rounded-full bg-peach-to text-sm font-bold text-ink">LM</span>
          <div>
            <p className="text-[11px] text-ink-muted">Parent</p>
            <p className="font-headline text-base font-bold text-ink">Good afternoon, Lerato</p>
          </div>
        </div>
        <span className="relative inline-flex size-10 items-center justify-center rounded-full bg-surface shadow-card">
          <Bell className="size-4 text-ink" />
          <span className="absolute top-2 right-2.5 size-2 rounded-full bg-rose-ink" />
        </span>
      </div>
      <div className="mx-4 mt-4 overflow-hidden rounded-[26px] bg-gradient-to-br from-peach-from to-peach-to p-5">
        <p className="text-xs font-medium text-ink/70">Grade 4A · Ms Dlamini</p>
        <p className="mt-1 font-headline text-2xl leading-tight font-bold text-ink">Ama Mensah</p>
        <div className="mt-4 flex items-center justify-between">
          <span className="rounded-full bg-surface/80 px-3 py-1.5 text-xs font-semibold text-ink">3 new updates</span>
          <span className="inline-flex size-9 items-center justify-center rounded-full bg-ink text-white">
            <ChevronRight className="size-4" />
          </span>
        </div>
      </div>
      <p className="mt-5 px-5 text-sm font-bold text-ink">Latest updates</p>
      <ul className="mt-2 flex flex-col gap-2 px-4">
        {UPDATES.map(({ title, when, chip, tone, icon: Icon }) => (
          <li key={title} className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-card">
            <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-full", tone)}>
              <Icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-ink">{title}</span>
              <span className="text-[11px] text-ink-muted">{when}</span>
            </span>
            <span className={cn("rounded-full px-2 py-1 text-[10px] font-semibold", tone)}>{chip}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto mb-3 flex justify-center">
        <div className="flex gap-1 rounded-full bg-ink p-1.5">
          {["Home", "Updates", "Settings"].map((t, i) => (
            <span key={t} className={cn("rounded-full px-4 py-2 text-[11px] font-semibold", i === 0 ? "bg-surface text-ink" : "text-white/70")}>{t}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Floating "approved" notification used around the hero phone. */
export function NotificationCard({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex w-64 items-center gap-3 rounded-[22px] bg-surface/95 p-3.5 shadow-float ring-1 ring-ink/5 backdrop-blur", className)}>
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-mint-to text-ink">
        <Check className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-bold text-ink">Update approved</span>
        <span className="block truncate text-xs text-ink-muted">Shared with Ama&apos;s family</span>
      </span>
    </div>
  );
}

/** Floating "review" pill: staff note in, parent summary out. */
export function ReviewPill({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex items-center gap-2 rounded-full bg-ink py-2 pr-4 pl-2 text-white shadow-float", className)}>
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-lavender-to text-ink">
        <ClipboardCheck className="size-4" />
      </span>
      <span className="text-xs font-semibold">Reviewed by Mr Botha</span>
    </div>
  );
}

/* ── Small tiles for the "how it works" bento ── */

export function RosterMock() {
  return (
    <div aria-hidden className="rounded-[22px] bg-surface p-4 shadow-float">
      <div className="flex items-center gap-2 rounded-full bg-surface-muted px-3 py-2 text-xs text-ink-muted">
        <Search className="size-3.5" /> Search learners
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {[
          ["AM", "Mensah, Ama", "Grade 4A", "bg-peach-from"],
          ["BB", "Botha, Ben", "Grade 4A", "bg-sky-from"],
          ["CN", "Naidoo, Chloe", "Grade 4B", "bg-mint-from"],
        ].map(([ini, name, cls, bg]) => (
          <li key={name} className="flex items-center gap-3">
            <span className={cn("inline-flex size-8 items-center justify-center rounded-full text-[11px] font-bold text-ink", bg)}>{ini}</span>
            <span className="flex-1 text-[13px] font-semibold text-ink">{name}</span>
            <span className="text-[11px] text-ink-muted">{cls}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-lavender-from px-3 py-2.5">
        <span className="text-[11px] font-semibold text-lavender-ink">Parent link code</span>
        <span className="font-mono text-sm font-bold tracking-widest text-ink">ABC-123-456</span>
      </div>
    </div>
  );
}

export function RegisterMock() {
  return (
    <div aria-hidden className="rounded-[22px] bg-surface p-4 shadow-float">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-ink">Grade 4A register</span>
        <span className="text-ink-muted">Today</span>
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {[
          { name: "Botha, Ben", status: "Present", icon: Check, style: "bg-success-soft text-success" },
          { name: "Mensah, Ama", status: "Present", icon: Check, style: "bg-success-soft text-success" },
          { name: "Naidoo, Chloe", status: "Absent", icon: X, style: "bg-danger-soft text-danger" },
          { name: "Zulu, Sipho", status: "Late", icon: Clock, style: "bg-peach-from text-peach-ink" },
        ].map(({ name, status, icon: Icon, style }) => (
          <li key={name} className="flex items-center justify-between rounded-2xl bg-surface-muted py-1.5 pr-1.5 pl-3">
            <span className="text-[13px] font-semibold text-ink">{name}</span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold", style)}>
              <Icon className="size-3.5" /> {status}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LogMock() {
  return (
    <div aria-hidden className="rounded-[22px] bg-surface p-4 shadow-float">
      <p className="text-[11px] font-semibold text-ink-muted">What kind of note?</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {["Positive", "Learning", "Behaviour", "Health"].map((t, i) => (
          <span key={t} className={cn("rounded-full px-3 py-1.5 text-[11px] font-semibold", i === 0 ? "bg-ink text-white" : "bg-surface-muted text-ink")}>{t}</span>
        ))}
      </div>
      <div className="mt-3 rounded-2xl bg-surface-muted px-3 py-2.5 text-[13px] text-ink">Great teamwork in science</div>
      <div className="mt-2 rounded-2xl bg-surface-muted px-3 py-2.5 text-[12px] leading-relaxed text-ink-muted">
        Ama helped her group finish the circuit experiment and explained it to the class.
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <Lock className="size-3" /> Stays with staff
      </div>
    </div>
  );
}

export function ReviewMock() {
  return (
    <div aria-hidden className="rounded-[22px] bg-surface p-4 shadow-float">
      <p className="text-[11px] font-semibold text-ink-muted">Message for the family</p>
      <div className="mt-2 rounded-2xl bg-rose-from/60 px-3 py-2.5 text-[12px] leading-relaxed text-ink">
        Ama worked brilliantly with her group in science today and helped her classmates understand the experiment.
      </div>
      <div className="mt-3 flex gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[11px] font-semibold text-white">
          <Check className="size-3.5" /> Approve
        </span>
        <span className="rounded-full bg-surface-muted px-4 py-2 text-[11px] font-semibold text-ink">Request changes</span>
      </div>
    </div>
  );
}

export function ParentMock() {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      <NotificationCard className="w-full" />
      <div className="rounded-[22px] bg-surface p-4 shadow-float">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-mint-from text-mint-ink">
            <Star className="size-4" />
          </span>
          <span className="text-[13px] font-bold text-ink">Great teamwork in science</span>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">Ama worked brilliantly with her group in science today…</p>
        <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink">
          <Send className="size-3" /> From Hillview Primary
        </span>
      </div>
    </div>
  );
}
