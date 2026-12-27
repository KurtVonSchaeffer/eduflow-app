import { cloneElement, useId, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const control =
  "w-full rounded-field bg-surface-muted px-4 text-base text-ink placeholder:text-ink-muted/80 transition outline-none focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-ink aria-invalid:bg-danger-soft aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-60";

type ControlProps = { id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean };

/** Label + control + hint + error, with ids and ARIA wired onto its single child. */
export function Field({ label, hint, error, id, className, children }: { label: string; hint?: string; error?: string | string[]; id?: string; className?: string; children: ReactElement<ControlProps> }) {
  const autoId = useId();
  const controlId = id ?? children.props.id ?? autoId;
  const message = Array.isArray(error) ? error[0] : error;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = message ? `${controlId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={controlId} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {cloneElement(children, {
        id: controlId,
        "aria-describedby": describedBy,
        "aria-invalid": message ? true : undefined,
      })}
      {hint && (
        <p id={hintId} className="text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {message && (
        <p id={errorId} className="text-xs font-medium text-danger">
          {message}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-28 py-3", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(control, "h-11 appearance-none bg-[url('data:image/svg+xml;utf8,<svg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2216%22%20height=%2216%22%20fill=%22none%22%20stroke=%22%235B6270%22%20stroke-width=%222%22><path%20d=%22m4%206%204%204%204-4%22/></svg>')] bg-[position:right_1rem_center] bg-no-repeat pr-10", className)} {...props} />;
}

export function Checkbox({ label, className, ...props }: Omit<ComponentProps<"input">, "type"> & { label: ReactNode }) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm text-ink", className)}>
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 rounded-md accent-ink" {...props} />
      <span>{label}</span>
    </label>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-field bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
      {message}
    </p>
  );
}
