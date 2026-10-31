"use client";

import { motion, useReducedMotion } from "motion/react";
import { Illustration, type IllustrationName } from "@/components/ui/illustration";

/** Decorative 3D objects that drift once and settle (no endless motion); static under reduced motion. */
export function FloatingObjects({ items }: { items: { name: IllustrationName; className: string; size?: number }[] }) {
  const reduce = useReducedMotion();
  return (
    <>
      {items.map(({ name, className, size = 120 }, i) =>
        reduce ? (
          <div key={name} className={className} aria-hidden>
            <Illustration name={name} size={size} priority />
          </div>
        ) : (
          <motion.div
            key={name}
            className={className}
            aria-hidden
            animate={{ y: [0, -8, 0], rotate: [0, i % 2 ? 3 : -3, 0] }}
            transition={{ duration: 3 + i * 0.5, ease: "easeInOut" }}
          >
            <Illustration name={name} size={size} priority />
          </motion.div>
        ),
      )}
    </>
  );
}
