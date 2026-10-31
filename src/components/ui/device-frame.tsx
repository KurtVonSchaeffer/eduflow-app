import Image from "next/image";
import { cn } from "@/lib/cn";

const tilts = { left: "-rotate-3", right: "rotate-3", none: "" };

/** CSS-only phone frame around a real product screenshot. */
export function DeviceFrame({ src, alt, width, height, tilt = "none", priority, className }: { src: string; alt: string; width: number; height: number; tilt?: keyof typeof tilts; priority?: boolean; className?: string }) {
  return (
    <div className={cn("rounded-[2.25rem] bg-ink p-2 shadow-float", tilts[tilt], className)}>
      <div className="overflow-hidden rounded-[1.75rem] bg-surface">
        <Image src={src} alt={alt} width={width} height={height} priority={priority} sizes="(min-width: 1024px) 320px, 70vw" className="h-auto w-full" />
      </div>
    </div>
  );
}
