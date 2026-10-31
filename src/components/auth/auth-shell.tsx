import { GraduationCap } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Illustration, type IllustrationName } from "@/components/ui/illustration";
import { gradientBg } from "@/components/ui/tone-classes";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2 font-headline text-lg font-extrabold tracking-tight text-ink", className)}>
      <span className="inline-flex size-9 items-center justify-center rounded-full bg-ink text-white">
        <GraduationCap aria-hidden className="size-5" />
      </span>
      EduFlow
    </Link>
  );
}

const POINTS = [
  "Class lists and parent links, managed by your school office.",
  "Teachers record observations; administrators review before anything reaches parents.",
  "Each family sees only their own children.",
];

/** Split layout for every auth page: gradient brand panel (lg+) beside the form card. */
export function AuthShell({
  title,
  subtitle,
  illustration,
  tone,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  illustration: IllustrationName;
  tone: Tone;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-2">
      <aside className={cn("relative m-4 hidden flex-col justify-between overflow-hidden rounded-hero p-10 lg:flex", gradientBg[tone])}>
        <Logo />
        <div className="relative z-10 max-w-md">
          <p className="font-headline text-4xl leading-tight font-extrabold tracking-tight text-ink">
            School-to-home communication your staff can trust.
          </p>
          <ul className="mt-8 flex flex-col gap-3 text-[15px] text-ink/80">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-ink" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <Illustration name={illustration} size={280} priority className="absolute top-6 right-6 size-44 xl:size-56" />
      </aside>

      <main className="flex flex-col items-center justify-center gap-8 px-4 py-10 sm:px-8">
        <Logo className="lg:hidden" />
        <div className="w-full max-w-md rounded-hero bg-surface p-6 shadow-card sm:p-8">
          <h1 className="font-headline text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="text-center text-sm text-ink-muted">{footer}</div>}
      </main>
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
      {children}
    </Link>
  );
}
