import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Real app screenshot from public/screenshots (see scripts/capture-screenshots.ts) in a
 * browser-window frame; a neutral placeholder until captured.
 */
export function Screenshot({ src, alt, priority, className }: { src: string; alt: string; priority?: boolean; className?: string }) {
  const exists = fs.existsSync(path.join(process.cwd(), "public", src));
  return (
    <figure className={cn("overflow-hidden rounded-card bg-surface shadow-float ring-1 ring-ink/5", className)}>
      <div aria-hidden className="flex items-center gap-1.5 border-b border-line bg-surface px-4 py-3">
        <span className="size-2.5 rounded-full bg-rose-to" />
        <span className="size-2.5 rounded-full bg-peach-to" />
        <span className="size-2.5 rounded-full bg-mint-to" />
      </div>
      {exists ? (
        <Image src={src} alt={alt} width={1280} height={800} priority={priority} sizes="(min-width: 1024px) 560px, 92vw" className="h-auto w-full" />
      ) : (
        <div className="flex aspect-[16/10] items-center justify-center p-6 text-center text-sm text-ink-muted">{alt}</div>
      )}
    </figure>
  );
}
