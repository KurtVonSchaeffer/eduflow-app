import { gradientBg } from "@/components/ui/tone-classes";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { Screenshot } from "./Screenshot";

export function RoleCard({ title, body, shot, alt, tone }: { title: string; body: string; shot: string; alt: string; tone: Tone }) {
  return (
    <article className={cn("flex h-full flex-col gap-5 rounded-hero p-6 sm:p-8", gradientBg[tone])}>
      <div>
        <h3 className="font-headline text-2xl font-bold text-ink">{title}</h3>
        <p className="mt-2 leading-relaxed text-ink/80">{body}</p>
      </div>
      <Screenshot src={shot} alt={alt} className="mt-auto" />
    </article>
  );
}
