import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { Illustration, type IllustrationName } from "./illustration";
import { gradientBg } from "./tone-classes";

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
    <section className={cn("relative overflow-hidden rounded-hero p-6 text-ink", gradientBg[tone], className)}>
      <div className={cn("relative z-10 flex flex-col gap-3", illustration && "pr-24 sm:pr-32")}>
        {eyebrow && <p className="text-sm font-medium text-ink/70">{eyebrow}</p>}
        <Heading title={title} className="line-clamp-2 break-words font-headline text-2xl font-bold text-ink">
          {title}
        </Heading>
        {meta && <div className="flex flex-wrap gap-2">{meta}</div>}
        {children}
        {action && <div className="mt-1">{action}</div>}
      </div>
      {illustration && (
        <Illustration
          name={illustration}
          size={140}
          className="absolute -right-2 -bottom-3 size-24 max-[359px]:hidden sm:size-32"
        />
      )}
    </section>
  );
}
