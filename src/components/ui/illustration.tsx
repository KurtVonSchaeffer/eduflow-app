import Image from "next/image";
import { cn } from "@/lib/cn";

export type IllustrationName =
  | "book" | "pencil" | "bell" | "calendar" | "chat" | "shield"
  | "lock" | "clipboard" | "star" | "megaphone" | "folder" | "check";

/** Decorative 3D object (CC0, see public/illustrations/LICENSE.md). `eager` for above-the-fold art, often the LCP image. */
export function Illustration({ name, size = 120, className, eager }: { name: IllustrationName; size?: number; className?: string; eager?: boolean }) {
  return (
    <Image
      src={`/illustrations/${name}.webp`}
      alt=""
      aria-hidden
      width={size}
      height={size}
      loading={eager ? "eager" : undefined}
      className={cn("pointer-events-none select-none", className)}
    />
  );
}
