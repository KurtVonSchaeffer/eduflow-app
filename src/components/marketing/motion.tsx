"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { Illustration, type IllustrationName } from "@/components/ui/illustration";

/** Fades content up once as it scrolls into view; static when reduced motion is preferred. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}

/** Decorative 3D objects that bob gently; static under reduced motion. */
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
            transition={{ duration: 5 + i, repeat: Infinity, ease: "easeInOut" }}
          >
            <Illustration name={name} size={size} priority />
          </motion.div>
        ),
      )}
    </>
  );
}
