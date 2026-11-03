import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Tooltip } from "./tooltip";

const iconButtonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-full transition duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        soft: "bg-surface text-ink shadow-card hover:bg-surface-muted",
        ghost: "text-ink hover:bg-surface-muted",
        primary: "bg-ink text-white hover:bg-ink/90",
      },
      size: { md: "size-11", lg: "size-12" },
    },
    defaultVariants: { variant: "soft", size: "md" },
  },
);

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> &
  VariantProps<typeof iconButtonVariants> & {
    /** Accessible name; also shown as the tooltip. */
    label: string;
    icon: LucideIcon;
    /** Renders a link instead of a button. */
    href?: string;
  };

export function IconButton({ label, icon: Icon, variant, size, href, className, ...props }: IconButtonProps) {
  const classes = cn(iconButtonVariants({ variant, size }), className);
  const glyph = <Icon aria-hidden className="size-5" strokeWidth={2} />;
  const control = href ? (
    <Link href={href} className={classes} aria-label={label}>
      {glyph}
    </Link>
  ) : (
    <button type="button" className={classes} aria-label={label} {...props}>
      {glyph}
    </button>
  );
  return <Tooltip content={label}>{control}</Tooltip>;
}
