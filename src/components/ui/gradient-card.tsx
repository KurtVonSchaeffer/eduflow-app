import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { Illustration, type IllustrationName } from "./illustration";
import { heroBg } from "./tone-classes";

export function GradientCard({
  tone,
  eyebrow,
  title,
  titleAs: Heading = "h2",
  meta,
  illustration,
  action,
  className,
  children,
}: {
  tone: Tone;
  eyebrow?: string;
  title: string;
  titleAs?: "h1" | "h2" | "h3";
  meta?: ReactNode;
  illustration?: IllustrationName;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section className={cn("relative isolate overflow-hidden rounded-hero p-6 text-ink sm:p-8", heroBg[tone], className)}>
      <div aria-hidden className="pointer-events-none absolute -top-20 -right-16 -z-10 size-64 rounded-full bg-white/35 blur-3xl" />
      <div className={cn("relative z-10 flex flex-col gap-3", illustration && "min-[360px]:pr-20 sm:pr-44")}>
        {eyebrow && <p className="w-fit rounded-full bg-surface/60 px-3 py-1 text-xs font-semibold text-ink">{eyebrow}</p>}
        <Heading title={title} className="line-clamp-3 break-words font-headline text-[1.75rem] leading-[1.08] font-extrabold tracking-[-0.02em] text-ink sm:text-4xl">
          {title}
        </Heading>
        {meta && <div className="flex flex-wrap gap-2">{meta}</div>}
        {children}
        {action && <div className="mt-2">{action}</div>}
      </div>
      {illustration && (
        <Illustration
          name={illustration}
          size={200}
          eager
          className="absolute -right-3 -bottom-4 size-24 rotate-6 drop-shadow-[0_18px_24px_rgb(14_17_22/0.18)] max-[359px]:hidden sm:-right-2 sm:size-44"
        />
      )}
    </section>
  );
}
