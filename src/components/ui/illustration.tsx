import Image from "next/image";
import { cn } from "@/lib/cn";

export type IllustrationName =
  | "book" | "pencil" | "bell" | "calendar" | "chat" | "shield"
  | "lock" | "clipboard" | "star" | "megaphone" | "folder" | "check";

/** Decorative 3D object (CC0, see public/illustrations/LICENSE.md). */
export function Illustration({ name, size = 120, className, priority }: { name: IllustrationName; size?: number; className?: string; priority?: boolean }) {
  return (
    <Image
      src={`/illustrations/${name}.webp`}
      alt=""
      aria-hidden
      width={size}
      height={size}
      priority={priority}
      className={cn("pointer-events-none select-none", className)}
    />
  );
}
